import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import type { ActionOp } from '../types.js';
import { AxionEngine } from '../core/engine.js';

const version = '0.1.0';

type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

function encode(value: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}

function failure(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: message }) }] };
}

const stepsSchema = z
  .array(
    z.object({
      op: z.enum(['click', 'fill', 'select', 'check', 'uncheck']).describe('Action operation'),
      ref: z.string().min(1).describe('Ref from the latest observe snapshot, e.g. e14'),
      value: z.string().optional().describe('Required for fill and select'),
    }),
  )
  .min(1)
  .max(64);

/**
 * Build the standard MCP server exposing the four proposal primitives:
 * observe / act_batch / inspect_roi / resume_hitl, plus the model self-report
 * tool request_human_takeover.
 */
export function createAxionMcpServer(engine: AxionEngine): McpServer {
  // One action/observation transaction at a time on the shared tab.
  let queue = Promise.resolve();
  function serial<T>(call: () => Promise<T>): Promise<T> {
    const pending = queue.then(call);
    queue = pending.then(() => {}, () => {});
    return pending;
  }
  const server = new McpServer(
    { name: 'axion-mcp', title: 'Evolith', version },
    {
      instructions:
        'Evolith: structured-first computer-use engine for 24K-context models. Call observe first; address controls by ref from the newest epoch only. Use act_batch for short confident action sequences. Never assume an action succeeded unless the post-action receipt is VERIFIED. When status is WAITING_FOR_HUMAN, stop and let a human call resume_hitl (resume or abort). Vision is a sparse fallback via inspect_roi.',
    },
  );

  server.registerTool(
    'observe',
    {
      title: 'Observe interface',
      description:
        'Return a compact semantic snapshot (usually 1.2K–2.8K estimated tokens) with stable short refs, boxes, states and recent State Diff context. Use view="skeleton" for large surfaces and region=... to drill down. Call this first and observe the epoch.',
      inputSchema: {
        view: z.enum(['auto', 'compact', 'skeleton']).optional(),
        region: z.string().optional(),
      },
    },
    async (args) => {
      try {
        return encode(await serial(() => engine.observe(args)));
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    'act_batch',
    {
      title: 'Execute a speculative action batch',
      description:
        'Execute an ordered short action sequence after local L0 pre-flight checks. Supports click/fill/select/check/uncheck. abort_on_mutation defaults to true; an unexpected dialog/menu stops before the next step. Each step returns a VERIFIED or UNVERIFIED_NO_EFFECT receipt. A WAITING_FOR_HUMAN result stops the batch; only resume_hitl can resolve it. Never invent success when status is UNVERIFIED_NO_EFFECT.',
      inputSchema: {
        steps: stepsSchema,
        expected_epoch: z
          .number()
          .int()
          .optional()
          .describe('Optional: the epoch the refs came from; stale epochs are rejected'),
        abort_on_mutation: z.boolean().optional(),
      },
    },
    async (args) => {
      try {
        const steps = args.steps.map((step) => {
          const next = { op: step.op as ActionOp, ref: step.ref } as {
            op: ActionOp;
            ref: string;
            value?: string;
          };
          if (step.value !== undefined) next.value = step.value;
          return next;
        });
        return encode(
          await serial(() => engine.actBatch(steps, {
            ...(args.expected_epoch !== undefined ? { expectedEpoch: args.expected_epoch } : {}),
            ...(args.abort_on_mutation !== undefined ? { abortOnMutation: args.abort_on_mutation } : {}),
          })),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    'inspect_roi',
    {
      title: 'Inspect a local ROI',
      description:
        'T4 explicit visual request. Clip a bounded 448–768px ROI from a target_ref or region_rect and ask the configured local VLM/Grounding adapter. Returns ROI geometry, estimated image tokens, answer and screen-space points. Without a VLM, a browser returns a cropped PNG with ROI_CAPTURED.',
      inputSchema: {
        target_ref: z.string().optional(),
        region_rect: z
          .object({
            x: z.number(),
            y: z.number(),
            width: z.number().positive(),
            height: z.number().positive(),
          })
          .optional(),
        query: z.string().min(1),
      },
    },
    async (args) => {
      try {
        const { imageBase64, ...result } = await serial(() => engine.inspectRoi(args));
        const reply = encode(result);
        if (!imageBase64) return reply;
        return { content: [...reply.content, { type: 'image' as const, data: imageBase64, mimeType: 'image/png' }] };
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    'resume_hitl',
    {
      title: 'Resolve the human-in-the-loop gate',
      description:
        'Call only after a human reviewed a WAITING_FOR_HUMAN payload. decision="resume" re-observes, verifies blockers were cleared, and continues the frozen batch (if any). decision="abort" drops the queue. Browser actions must be completed by the human. Browser mode discards the queue and resume never replays those actions. While waiting, all other tools are locked.',
      inputSchema: {
        decision: z.enum(['resume', 'abort']),
      },
    },
    async (args) => {
      try {
        return encode(await serial(() => engine.resumeHitl(args.decision)));
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    'request_human_takeover',
    {
      title: 'Request human takeover',
      description:
        'Model-initiated self-report: stop the queue and enter WAITING_FOR_HUMAN for human review. It cannot bypass the gate; the human must call resume_hitl.',
      inputSchema: {
        reason: z.string().min(1),
      },
    },
    async (args) => {
      try {
        return encode(await serial(() => engine.requestHumanTakeover(args.reason)));
      } catch (error) {
        return failure(error);
      }
    },
  );

  return server;
}

export async function runStdioMcpServer(engine: AxionEngine): Promise<void> {
  const server = createAxionMcpServer(engine);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

export const SERVER_VERSION = version;

/** @deprecated Use createAxionMcpServer. */
export { createAxionMcpServer as createHybridActMcpServer };
