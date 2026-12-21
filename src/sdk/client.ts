import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StdioClientTransport,
  type StdioServerParameters,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import type { ActionStep, BatchResult, HitlDecision, ObserveResult } from '../types.js';
import type {
  BatchOptions,
  InspectRoiInput,
  InspectRoiResult,
  ObserveOptions,
} from '../core/engine.js';

const CLIENT_INFO = { name: 'hybridact-sdk', version: '0.1.0' };

interface TextContent {
  type: string;
  text?: string;
}

/**
 * Small TypeScript SDK for talking to the stdio MCP server.
 * It uses the official MCP client transport and decodes HybridAct's JSON text
 * payloads into typed results. It is usable from any Node 22+ process.
 */
export class HybridActSdkClient {
  private constructor(
    private readonly client: Client,
    private readonly transport?: StdioClientTransport,
  ) {}

  static async stdio(server: StdioServerParameters): Promise<HybridActSdkClient> {
    const transport = new StdioClientTransport(server);
    const client = new Client(CLIENT_INFO);
    await client.connect(transport);
    return new HybridActSdkClient(client, transport);
  }

  private async call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const result = (await this.client.callTool({ name, arguments: args })) as {
      content?: TextContent[];
      isError?: boolean;
    };
    const text = result.content?.find((block) => block.type === 'text')?.text ?? '';
    if (result.isError) throw new Error(`HybridAct MCP tool ${name} failed: ${text}`);
    return JSON.parse(text) as T;
  }

  async listTools(): Promise<string[]> {
    const result = await this.client.listTools();
    return result.tools.map((tool) => tool.name);
  }

  observe(options: ObserveOptions = {}): Promise<ObserveResult> {
    return this.call<ObserveResult>('observe', {
      ...(options.view ? { view: options.view } : {}),
      ...(options.region ? { region: options.region } : {}),
    });
  }

  actBatch(steps: ActionStep[], options: BatchOptions = {}): Promise<BatchResult> {
    return this.call<BatchResult>('act_batch', {
      steps,
      ...(options.expectedEpoch !== undefined ? { expected_epoch: options.expectedEpoch } : {}),
      ...(options.abortOnMutation !== undefined ? { abort_on_mutation: options.abortOnMutation } : {}),
    });
  }

  inspectRoi(input: InspectRoiInput): Promise<InspectRoiResult> {
    return this.call<InspectRoiResult>('inspect_roi', { ...input });
  }

  resumeHitl(decision: HitlDecision): Promise<BatchResult> {
    return this.call<BatchResult>('resume_hitl', { decision });
  }

  requestHumanTakeover(reason: string): Promise<BatchResult> {
    return this.call<BatchResult>('request_human_takeover', { reason });
  }

  async close(): Promise<void> {
    await this.client.close();
    await this.transport?.close();
  }
}

/** Connect to a local HybridAct stdio server built from this repo. */
export async function connectLocalSdk(options: {
  command?: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
} = {}): Promise<HybridActSdkClient> {
  return HybridActSdkClient.stdio({
    command: options.command ?? process.execPath,
    args: options.args ?? ['dist/cli.js', 'mcp'],
    ...(options.cwd ? { cwd: options.cwd } : {}),
    ...(options.env ? { env: options.env } : {}),
  });
}
