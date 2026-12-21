import {
  ALLOWED_TOOLS_WHILE_WAITING,
  CONTEXT_WINDOW_TOKENS,
  DEFAULT_SNAPSHOT_BUDGET,
} from '../constants.js';
import type {
  ActionStep,
  BatchResult,
  Box,
  CompactSnapshot,
  ComputerAdapter,
  HitlBlock,
  HitlDecision,
  ObserveResult,
  RawObservation,
  VisionAdapter,
  VisionRoute,
} from '../types.js';
import { ContextLedger, type LedgerIngestMeta } from './context-ledger.js';
import { HitlGate } from './hitl.js';
import { detectInterruption, formatStep, preflightStep } from './preflight.js';
import { computeRoi, normalizedToScreen, type RoiCrop } from './roi.js';
import { SparseVisionRouter } from './router.js';
import { compileSnapshot } from './snapshot.js';
import { verifyAction } from './verifier.js';

export interface AxionEngineOptions {
  adapter: ComputerAdapter;
  ledger?: ContextLedger;
  router?: SparseVisionRouter;
  gate?: HitlGate;
  vision?: VisionAdapter;
  snapshotBudget?: number;
  contextBudget?: number;
}

export interface ObserveOptions {
  view?: 'auto' | 'compact' | 'skeleton';
  region?: string;
}

export interface BatchOptions {
  /** Optional guard: the snapshot epoch the caller based its refs on. */
  expectedEpoch?: number;
  /** Default true. Stop an intermediate batch if a blocker appears. */
  abortOnMutation?: boolean;
}

export interface InspectRoiInput {
  target_ref?: string;
  region_rect?: Box;
  query: string;
}

export interface InspectRoiResult {
  imageBase64?: string;
  status: 'ROI_CAPTURED' | 'VISION_RESULT' | 'VISION_NOT_CONFIGURED' | 'WAITING_FOR_HUMAN' | 'INVALID_REQUEST';
  message?: string;
  targetRef?: string;
  query?: string;
  roi?: RoiCrop;
  imageTokensEstimate?: number;
  answer?: string;
  points?: { normalized: { x: number; y: number }; screen: { x: number; y: number }; label?: string }[];
  route?: VisionRoute;
  block?: HitlBlock;
  allowedTools?: string[];
}

interface PendingBatch {
  steps: ActionStep[];
  blockId: string;
  abortOnMutation: boolean;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * AxionEngine — orchestrates the four proposed subsystems:
 * compact snapshot compiler → sparse vision router → speculative batch
 * executor → non-bypassable HITL gate + post-action verifier.
 */
export class AxionEngine {
  readonly adapter: ComputerAdapter;
  readonly ledger: ContextLedger;
  readonly router: SparseVisionRouter;
  readonly gate: HitlGate;
  readonly vision?: VisionAdapter;
  readonly snapshotBudget: number;

  private latestRaw?: RawObservation;
  private latestSnapshot?: CompactSnapshot;
  private pendingBatch?: PendingBatch;

  constructor(options: AxionEngineOptions) {
    this.adapter = options.adapter;
    this.ledger = options.ledger ?? new ContextLedger(options.contextBudget ?? CONTEXT_WINDOW_TOKENS);
    this.router = options.router ?? new SparseVisionRouter();
    this.gate = options.gate ?? new HitlGate();
    this.vision = options.vision;
    this.snapshotBudget = options.snapshotBudget ?? DEFAULT_SNAPSHOT_BUDGET;
  }

  getSnapshot(): CompactSnapshot | undefined {
    return this.latestSnapshot;
  }

  getRawObservation(): RawObservation | undefined {
    return this.latestRaw;
  }

  /** Whether a human decision is currently required. */
  isWaitingForHuman(): boolean {
    return this.gate.isWaiting();
  }

  /** Read a fresh adapter observation and keep the canonical compact form. */
  private async readState(): Promise<{ raw: RawObservation; snapshot: CompactSnapshot }> {
    const raw = await this.adapter.observe();
    const snapshot = compileSnapshot(raw, { view: 'compact', maxTokens: this.snapshotBudget });
    this.latestRaw = raw;
    this.latestSnapshot = snapshot;
    return { raw, snapshot };
  }

  private ingestIfNew(snapshot: CompactSnapshot, meta: LedgerIngestMeta): void {
    if (this.ledger.latestEpoch === snapshot.epoch) return;
    this.ledger.ingest(snapshot, meta);
  }

  private waitingResult(
    block: HitlBlock,
    snapshot?: CompactSnapshot,
    raw?: RawObservation,
  ): BatchResult {
    return {
      status: 'WAITING_FOR_HUMAN',
      completed: 0,
      total: 0,
      receipts: [],
      block,
      allowedTools: [...ALLOWED_TOOLS_WHILE_WAITING],
      ...(snapshot ? { snapshot } : {}),
      ...(raw && snapshot ? { visionRoute: this.router.evaluate(raw, snapshot) } : {}),
      context: this.ledger.summary(),
    };
  }

  async observe(options: ObserveOptions = {}): Promise<ObserveResult> {
    if (this.gate.block) {
      return {
        status: 'WAITING_FOR_HUMAN',
        block: this.gate.block,
        allowedTools: [...ALLOWED_TOOLS_WHILE_WAITING],
        snapshot: this.latestSnapshot,
        context: this.ledger.summary(),
      };
    }

    const { raw, snapshot } = await this.readState();
    this.ingestIfNew(snapshot, { action: 'observe', outcome: 'OBSERVED' });

    const display = compileSnapshot(raw, {
      view: options.view ?? 'auto',
      ...(options.region ? { region: options.region } : {}),
      maxTokens: this.snapshotBudget,
    });
    const visionRoute = this.router.evaluate(raw, snapshot);
    return {
      status: 'OBSERVED',
      snapshot: display,
      context: this.ledger.summary(),
      visionRoute,
    };
  }

  async actBatch(steps: ActionStep[], options: BatchOptions = {}): Promise<BatchResult> {
    if (this.gate.block) {
      return this.waitingResult(this.gate.block, this.latestSnapshot, this.latestRaw);
    }
    if (!Array.isArray(steps) || steps.length === 0) {
      return {
        status: 'PRECHECK_FAILED',
        completed: 0,
        total: 0,
        receipts: [],
        failedStep: 0,
        code: 'INVALID_STEP',
        message: 'act_batch requires a non-empty steps array',
        context: this.ledger.summary(),
      };
    }

    const { raw, snapshot } = await this.readState();
    this.ingestIfNew(snapshot, { action: 'observe', outcome: 'OBSERVED' });

    if (options.expectedEpoch !== undefined && options.expectedEpoch !== raw.epoch) {
      return {
        status: 'PRECHECK_FAILED',
        completed: 0,
        total: steps.length,
        receipts: [],
        failedStep: 0,
        step: steps[0],
        code: 'STALE_REF',
        message: `ref_epoch ${options.expectedEpoch} is stale (current epoch ${raw.epoch}); call observe again`,
        snapshot,
        context: this.ledger.summary(),
        visionRoute: this.router.evaluate(raw, snapshot),
      };
    }

    const block = this.gate.assess(raw, steps);
    if (block) {
      this.pendingBatch = this.adapter.manualHandoff ? undefined : {
        steps: [...steps],
        blockId: block.id,
        abortOnMutation: options.abortOnMutation ?? true,
      };
      return this.waitingResult(block, snapshot, raw);
    }

    return this.executeBatch(steps, raw, snapshot, { abortOnMutation: options.abortOnMutation ?? true }, false);
  }

  private async executeBatch(
    steps: ActionStep[],
    startRaw: RawObservation,
    startSnapshot: CompactSnapshot,
    options: { abortOnMutation: boolean },
    resumed: boolean,
  ): Promise<BatchResult> {
    let currentRaw = startRaw;
    let currentSnapshot = startSnapshot;
    const receipts: BatchResult['receipts'] = [];
    let completed = 0;

    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index] as ActionStep;
      if (index > 0 && this.adapter.manualHandoff) {
        const block = this.gate.assess(currentRaw, [step]);
        if (block) {
          return { ...this.waitingResult(block, currentSnapshot, currentRaw), completed, total: steps.length, receipts };
        }
      }
      const preflight = preflightStep(step, currentRaw);
      if (!preflight.ok) {
        return {
          status: 'PRECHECK_FAILED',
          completed,
          total: steps.length,
          receipts,
          failedStep: index,
          step,
          code: preflight.code,
          message: preflight.message,
          snapshot: currentSnapshot,
          context: this.ledger.summary(),
          visionRoute: this.router.evaluate(currentRaw, currentSnapshot),
        };
      }

      try {
        await this.adapter.perform(step);
      } catch (error) {
        let afterRaw = currentRaw;
        let afterSnapshot = currentSnapshot;
        try {
          afterRaw = await this.adapter.observe();
          afterSnapshot = compileSnapshot(afterRaw, { view: 'compact', maxTokens: this.snapshotBudget });
          this.latestRaw = afterRaw;
          this.latestSnapshot = afterSnapshot;
        } catch {
          // Keep the last known snapshot; report the action failure below.
        }
        return {
          status: 'ACTION_FAILED',
          completed,
          total: steps.length,
          receipts,
          failedStep: index,
          step,
          message: `adapter rejected ${formatStep(step)}: ${errorMessage(error)}`,
          snapshot: afterSnapshot,
          context: this.ledger.summary(),
          visionRoute: this.router.evaluate(afterRaw, afterSnapshot),
        };
      }

      const afterRaw = await this.adapter.observe();
      const afterSnapshot = compileSnapshot(afterRaw, { view: 'compact', maxTokens: this.snapshotBudget });
      this.latestRaw = afterRaw;
      this.latestSnapshot = afterSnapshot;

      const receipt = verifyAction(step, currentRaw, afterRaw, { preflight });
      receipts.push(receipt);
      this.ledger.ingest(afterSnapshot, {
        action: formatStep(step),
        outcome: receipt.status,
      });

      if (receipt.status === 'UNVERIFIED_NO_EFFECT') {
        this.router.recordVerificationFailure(step.ref);
        return {
          status: 'UNVERIFIED_NO_EFFECT',
          completed,
          total: steps.length,
          receipts,
          failedStep: index,
          step,
          code: receipt.code,
          diagnostic: receipt.detail,
          snapshot: afterSnapshot,
          context: this.ledger.summary(),
          visionRoute: this.router.evaluate(afterRaw, afterSnapshot),
        };
      }

      this.router.recordVerificationSuccess(step.ref);
      completed += 1;

      if (index < steps.length - 1 && options.abortOnMutation) {
        const interruption =
          afterRaw.interruption ?? detectInterruption(currentSnapshot, afterSnapshot);
        if (interruption) {
          return {
            status: 'ABORTED_ON_MUTATION',
            completed,
            total: steps.length,
            receipts,
            interruption,
            snapshot: afterSnapshot,
            context: this.ledger.summary(),
            visionRoute: this.router.evaluate(afterRaw, afterSnapshot),
          };
        }
      }

      currentRaw = afterRaw;
      currentSnapshot = afterSnapshot;
    }

    return {
      status: 'VERIFIED',
      completed,
      total: steps.length,
      receipts,
      snapshot: currentSnapshot,
      context: this.ledger.summary(),
      visionRoute: this.router.evaluate(currentRaw, currentSnapshot),
      resumed,
    };
  }

  /**
   * Human gate resolution. Resume re-observes and verifies that an obstacle
   * (CAPTCHA / password field) is actually gone, then continues the frozen
   * batch, ignoring only the block the human approved. Abort drops the queue.
   */
  async resumeHitl(decision: HitlDecision): Promise<BatchResult> {
    const block = this.gate.block;
    if (!block) {
      return {
        status: 'ACTION_FAILED',
        completed: 0,
        total: 0,
        receipts: [],
        code: 'NO_ACTIVE_HITL',
        message: 'there is no WAITING_FOR_HUMAN block to resolve',
        context: this.ledger.summary(),
      };
    }
    if (decision === 'abort') {
      this.gate.clear(block.id);
      this.pendingBatch = undefined;
      return {
        status: 'ABORTED',
        completed: 0,
        total: 0,
        receipts: [],
        block,
        message: 'human aborted the gated task',
        snapshot: this.latestSnapshot,
        context: this.ledger.summary(),
      };
    }
    if (decision !== 'resume') {
      throw new Error(`invalid HITL decision: ${String(decision)}`);
    }

    const { raw, snapshot } = await this.readState();
    this.ingestIfNew(snapshot, { action: 'resume_hitl', outcome: 'HUMAN_RESUMED' });

    const obstacle = this.gate.stillBlocking(block, raw);
    if (obstacle) {
      return {
        status: 'STILL_WAITING_FOR_HUMAN',
        completed: 0,
        total: 0,
        receipts: [],
        block,
        message: obstacle,
        allowedTools: [...ALLOWED_TOOLS_WHILE_WAITING],
        snapshot,
        context: this.ledger.summary(),
        visionRoute: this.router.evaluate(raw, snapshot),
      };
    }

    this.gate.clear(block.id);
    const pending = this.pendingBatch && this.pendingBatch.blockId === block.id ? this.pendingBatch : undefined;
    this.pendingBatch = undefined;

    if (!pending) {
      return {
        status: 'RESUMED',
        completed: 0,
        total: 0,
        receipts: [],
        block,
        snapshot,
        context: this.ledger.summary(),
        visionRoute: this.router.evaluate(raw, snapshot),
        resumed: true,
      };
    }

    // A second, distinct trigger in the same frozen queue must still be gated.
    const nextBlock = this.gate.assess(raw, pending.steps, { ignoreBlock: block });
    if (nextBlock) {
      this.pendingBatch = { ...pending, blockId: nextBlock.id };
      return this.waitingResult(nextBlock, snapshot, raw);
    }

    return this.executeBatch(
      pending.steps,
      raw,
      snapshot,
      { abortOnMutation: pending.abortOnMutation },
      true,
    );
  }

  async requestHumanTakeover(reason: string): Promise<BatchResult> {
    if (this.gate.block) return this.waitingResult(this.gate.block, this.latestSnapshot, this.latestRaw);
    const { raw, snapshot } = await this.readState();
    this.ingestIfNew(snapshot, { action: 'request_human_takeover', outcome: 'OBSERVED' });
    const block = this.gate.requestFromModel(reason, raw.epoch);
    this.pendingBatch = undefined;
    return this.waitingResult(block, snapshot, raw);
  }

  async inspectRoi(input: InspectRoiInput): Promise<InspectRoiResult> {
    if (this.gate.block) {
      return {
        status: 'WAITING_FOR_HUMAN',
        block: this.gate.block,
        allowedTools: [...ALLOWED_TOOLS_WHILE_WAITING],
      };
    }

    const targetRef = input.target_ref;
    if (!targetRef && !input.region_rect) {
      return { status: 'INVALID_REQUEST', message: 'inspect_roi requires target_ref or region_rect' };
    }

    const { raw, snapshot } = await this.readState();
    this.ingestIfNew(snapshot, { action: 'observe', outcome: 'OBSERVED' });

    let box: Box | undefined = input.region_rect;
    if (targetRef) {
      const element = raw.elements.find((candidate) => candidate.ref === targetRef);
      if (!element) {
        return { status: 'INVALID_REQUEST', message: `target_ref ${targetRef} is not in epoch ${raw.epoch}` };
      }
      box = element.box;
      if (!box) {
        return { status: 'INVALID_REQUEST', message: `target_ref ${targetRef} has no bounding box for ROI clipping` };
      }
    }
    if (!box) {
      return { status: 'INVALID_REQUEST', message: 'no usable box was provided' };
    }

    const roi = computeRoi(box, raw.viewport);
    const route = this.router.evaluate(raw, snapshot, {
      explicit: true,
      ...(targetRef ? { targetRef } : {}),
    });

    const imageBase64 = await this.adapter.captureRoi?.(roi);
    if (!this.vision && imageBase64) {
      return { status: 'ROI_CAPTURED', targetRef, query: input.query, roi, route, imageBase64,
        imageTokensEstimate: roi.estimatedImageTokens };
    }
    if (!this.vision) {
      return {
        status: 'VISION_NOT_CONFIGURED',
        targetRef,
        query: input.query,
        roi,
        imageTokensEstimate: roi.estimatedImageTokens,
        route,
        message:
          'ROI is ready, but no local VLM adapter is configured. Mount Qwen3-VL-2B/4B via PolyStrata/Ollama and pass a VisionAdapter.',
      };
    }

    const reading = await this.vision.inspect({
      ...(imageBase64 ? { imageRef: 'data:image/png;base64,' + imageBase64 } : {}),
      ...(targetRef ? { targetRef } : {}),
      query: input.query,
      roi: { x: roi.x, y: roi.y, width: roi.width, height: roi.height },
    });
    return {
      status: 'VISION_RESULT',
      targetRef,
      query: input.query,
      roi,
      imageTokensEstimate: roi.estimatedImageTokens,
      answer: reading.answer,
      points: reading.points?.map((point) => {
        const screen = normalizedToScreen(point, roi);
        return {
          normalized: { x: point.x, y: point.y },
          screen: { x: screen.x, y: screen.y },
          ...(point.label ? { label: point.label } : {}),
        };
      }),
      route,
    };
  }
}

/** @deprecated Use AxionEngine and AxionEngineOptions. */
export { AxionEngine as HybridActEngine, type AxionEngineOptions as HybridActEngineOptions };
