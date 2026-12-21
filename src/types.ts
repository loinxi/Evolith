/**
 * Shared domain types for Evolith.
 *
 * The engine is driver-agnostic: browser CDP, a desktop UIA/AX bridge, a
 * headless Playwright bridge or an in-memory harness all speak the same
 * RawObservation/ActionStep vocabulary.
 */

export type Ref = string;

export interface Viewport {
  width: number;
  height: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Cross-team causal action vocabulary. */
export type ActionOp = 'click' | 'fill' | 'select' | 'check' | 'uncheck';

export interface ActionStep {
  op: ActionOp;
  ref: Ref;
  value?: string;
}

export interface NetworkEvent {
  url: string;
  method?: string;
  status: number;
  ok?: boolean;
  /** Optional parsed response body, used to catch business-level failure JSON. */
  body?: unknown;
  resourceType?: string;
}

/** A small grayscale frame used by the local pixel-diff probe. */
export interface PixelFrame {
  width: number;
  height: number;
  /** Values in [0, 255], row-major, length = width * height. */
  gray: number[];
}

export interface RawElement {
  ref: Ref;
  /** e.g. button, link, input, textbox, combobox, checkbox, canvas, heading. */
  role: string;
  name?: string;
  value?: string;
  box?: Box;
  /** Used by the Skeleton view to group elements into regions. */
  region?: string;
  hidden?: boolean;
  enabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  checked?: boolean;
  focused?: boolean;
  /** Ref of a top-layer element covering this one (L0 occlusion result). */
  occludedBy?: Ref;
  /** True when hit-test at the element's center does not reach the element. */
  topmost?: boolean;
  /** e.g. canvas, webgl, svg, custom-control. */
  visual?: string;
  /** A control with no accessible name: a candidate for the vision route. */
  iconOnly?: boolean;
  badge?: string;
  inputType?: string;
  /** Adapter hint that the action semantics are high risk (payment, delete...). */
  highRisk?: boolean;
  /** Semantic node explicitly retained by an adapter (heading, notice, etc.). */
  keep?: boolean;
  attributes?: Record<string, string | number | boolean>;
}

export interface RawObservation {
  /** Monotonic state revision. Repeated observations without mutation keep it. */
  epoch: number;
  url?: string;
  title?: string;
  application?: string;
  viewport: Viewport;
  /** Active window/iframe area. Falls back to viewport when omitted. */
  activeWindow?: Viewport;
  elements: RawElement[];
  focusedRef?: Ref | null;
  /** Network events captured since the previous observation. */
  network?: NetworkEvent[];
  /** Shared pages need target-specific evidence instead of arbitrary DOM churn. */
  strictClickEvidence?: boolean;
  /** Optional canvas/ROI pixel frames keyed by element ref. */
  pixels?: Record<Ref, PixelFrame>;
  /** Adapter-provided interruption hint, e.g. "dynamic-menu-opened". */
  interruption?: string | null;
}

export interface CompactElement {
  ref: Ref;
  role: string;
  name?: string;
  value?: string;
  box?: Box;
  region?: string;
  state?: string[];
  badge?: string;
  visual?: string;
  iconOnly?: boolean;
  inputType?: string;
}

export interface SkeletonRegion {
  region: string;
  elements: number;
  interactive: number;
  tokens: number;
  /** Short sample of the most useful controls in this region. */
  sample: string;
}

export interface SnapshotStats {
  rawElements: number;
  keptElements: number;
  prunedElements: number;
  interactiveCount: number;
  estimatedTokens: number;
  budgetTokens: number;
}

export type SnapshotView = 'compact' | 'skeleton' | 'drilldown';

export interface CompactSnapshot {
  epoch: number;
  url?: string;
  title?: string;
  application?: string;
  viewport: Viewport;
  elements: CompactElement[];
  skeleton?: SkeletonRegion[];
  focusedRef?: Ref | null;
  view: SnapshotView;
  region?: string;
  stats: SnapshotStats;
  /** Exact text intended for the 24K model context. */
  rendered: string;
}

export interface CompileOptions {
  /** auto = compact, switching to skeleton over maxTokens. */
  view?: 'auto' | 'compact' | 'skeleton';
  /** Drill down into a region from the skeleton view. */
  region?: string;
  /** Hard budget for compact view. Default: DEFAULT_SNAPSHOT_BUDGET. */
  maxTokens?: number;
}

export interface ModifiedElement {
  ref: Ref;
  before: CompactElement;
  after: CompactElement;
  fields: string[];
}

export interface StateDiff {
  fromEpoch: number;
  toEpoch: number;
  added: CompactElement[];
  removed: CompactElement[];
  modified: ModifiedElement[];
  rendered: string;
  tokens: number;
  summary: string;
}

export type VisionTriggerCode = 'T1' | 'T2' | 'T3' | 'T4';

export interface VisionTrigger {
  code: VisionTriggerCode;
  refs: Ref[];
  reason: string;
}

export interface VisionRoute {
  shouldInspect: boolean;
  triggers: VisionTrigger[];
  reason: string;
}

export type HitlTriggerCode =
  | 'CAPTCHA'
  | 'PASSWORD'
  | 'HIGH_RISK_ACTION'
  | 'SENSITIVE_PATH'
  | 'MODEL_REQUEST';

export interface HitlBlock {
  id: string;
  code: HitlTriggerCode;
  reason: string;
  /** Ref of the element that caused the block (when relevant). */
  ref?: Ref;
  label?: string;
  suggestedHumanAction: string;
  snapshotEpoch: number;
}

export type HitlDecision = 'resume' | 'abort';

export type VerificationLayerStatus = 'PASS' | 'FAIL' | 'SKIPPED';

export type VerificationCode =
  | 'VALUE_VERIFIED'
  | 'CHECKBOX_VERIFIED'
  | 'EFFECT_VERIFIED'
  | 'NETWORK_VERIFIED'
  | 'PIXEL_VERIFIED'
  | 'L0_BLOCKED'
  | 'VALUE_MISMATCH'
  | 'CHECKBOX_MISMATCH'
  | 'NO_EFFECT'
  | 'NETWORK_ERROR'
  | 'PIXEL_UNCHANGED'
  | 'ELEMENT_DISAPPEARED'
  | 'NOT_VERIFIABLE';

export interface VerificationReceipt {
  status: 'VERIFIED' | 'UNVERIFIED_NO_EFFECT';
  code: VerificationCode;
  step: ActionStep;
  layers: {
    L0: VerificationLayerStatus;
    L1: VerificationLayerStatus;
    L2: VerificationLayerStatus;
  };
  detail: string;
  diagnostics: string[];
  /** Compact evidence useful to a self-healing model. */
  evidence: {
    value?: string;
    expectedValue?: string;
    urlChanged?: boolean;
    networkStatuses?: number[];
    changedRefs?: Ref[];
    pixelMse?: number;
  };
  epochBefore: number;
  epochAfter: number;
}

export type PreflightErrorCode =
  | 'INVALID_STEP'
  | 'STALE_REF'
  | 'DISABLED'
  | 'READONLY'
  | 'OCCLUDED'
  | 'OUT_OF_VIEWPORT'
  | 'NOT_ACTIONABLE';

export interface PreflightResult {
  ok: boolean;
  code?: PreflightErrorCode;
  message?: string;
  durationMs: number;
}

export interface ContextSummary {
  estimatedTokens: number;
  budgetTokens: number;
  recentDiffCount: number;
  foldedCount: number;
  latestEpoch?: number;
}

export interface ObserveResult {
  status: 'OBSERVED' | 'WAITING_FOR_HUMAN';
  snapshot?: CompactSnapshot;
  context?: ContextSummary;
  visionRoute?: VisionRoute;
  block?: HitlBlock;
  allowedTools?: string[];
}

export type BatchStatus =
  | 'VERIFIED'
  | 'UNVERIFIED_NO_EFFECT'
  | 'PRECHECK_FAILED'
  | 'ABORTED_ON_MUTATION'
  | 'WAITING_FOR_HUMAN'
  | 'ACTION_FAILED'
  | 'STILL_WAITING_FOR_HUMAN'
  | 'RESUMED'
  | 'ABORTED';

export interface BatchResult {
  status: BatchStatus;
  completed: number;
  total: number;
  receipts: VerificationReceipt[];
  snapshot?: CompactSnapshot;
  context?: ContextSummary;
  visionRoute?: VisionRoute;
  failedStep?: number;
  step?: ActionStep;
  code?: string;
  message?: string;
  diagnostic?: string;
  interruption?: string;
  block?: HitlBlock;
  allowedTools?: string[];
  /** Set when this result is the continuation after resume_hitl. */
  resumed?: boolean;
}

export interface AdapterHealth {
  name: string;
  kind: string;
  ok: boolean;
  detail: string;
}

export interface VisualReading {
  answer: string;
  /** Optional points in the ROI-normalized [0, 1000] coordinate space. */
  points?: { x: number; y: number; label?: string }[];
  tokens?: number;
}

export interface VisionRequest {
  targetRef?: Ref;
  query: string;
  roi: { x: number; y: number; width: number; height: number };
  imageRef?: string;
}

/** Optional local VLMs / Grounding adapters implement this. */
export interface VisionAdapter {
  inspect(request: VisionRequest): Promise<VisualReading>;
}

/**
 * Driver boundary. Adapters may wrap a restricted CDP bridge, a macOS AX /
 * Windows UIA driver, or an in-memory test double.
 */
export interface ComputerAdapter {
  readonly name: string;
  readonly kind: string;
  observe(): Promise<RawObservation>;
  perform(step: ActionStep): Promise<void>;
  /** Optional capability check used by `doctor`. */
  health?(): Promise<AdapterHealth>;
  /** Human actions are completed outside MCP and must never be replayed. */
  readonly manualHandoff?: boolean;
  /** PNG encoded as base64 for the requested viewport rectangle. */
  captureRoi?(box: Box): Promise<string>;
}
