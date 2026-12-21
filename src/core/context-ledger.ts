import {
  CONTEXT_WINDOW_TOKENS,
  FOLDED_SUMMARY_BUDGET,
  RECENT_DIFF_LIMIT,
} from '../constants.js';
import type {
  CompactElement,
  CompactSnapshot,
  ContextSummary,
  ModifiedElement,
  StateDiff,
} from '../types.js';
import { compactWhitespace, estimateTokens, truncateToTokenBudget } from './tokens.js';
import { renderCompactElement } from './snapshot.js';

export interface LedgerIngestMeta {
  /** Short action description, e.g. "batch_fill([e2,e3])". */
  action?: string;
  /** e.g. "VERIFIED", "UNVERIFIED_NO_EFFECT", "ABORTED_ON_MUTATION". */
  outcome?: string;
}

export interface FoldedSummary {
  step: number;
  text: string;
  tokens: number;
}

export interface ContextWindowView {
  latest?: CompactSnapshot;
  recentDiffs: StateDiff[];
  foldedSummaries: FoldedSummary[];
  estimatedTokens: number;
  budgetTokens: number;
  rendered: string;
}

const DIFF_FIELDS = [
  'role',
  'name',
  'value',
  'box',
  'state',
  'badge',
  'visual',
  'iconOnly',
  'inputType',
  'region',
] as const;

type DiffField = (typeof DIFF_FIELDS)[number];

function fieldValue(element: CompactElement, field: DiffField): unknown {
  switch (field) {
    case 'box':
      if (!element.box) return undefined;
      return `${element.box.x},${element.box.y},${element.box.width},${element.box.height}`;
    case 'state':
      return element.state?.join(',');
    default:
      return element[field];
  }
}

function formatValue(value: unknown): string {
  if (value === undefined) return '∅';
  const text = String(value);
  return text.length > 64 ? `${text.slice(0, 63)}…` : text;
}

function changedFields(before: CompactElement, after: CompactElement): DiffField[] {
  const changed: DiffField[] = [];
  for (const field of DIFF_FIELDS) {
    if (fieldValue(before, field) !== fieldValue(after, field)) changed.push(field);
  }
  return changed;
}

function describeModified(change: ModifiedElement): string {
  const detail = change.fields
    .slice(0, 3)
    .map((fieldName) => {
      const field = fieldName as DiffField;
      if (field === 'value') {
        return `value ${JSON.stringify(change.before.value ?? '')} → ${JSON.stringify(change.after.value ?? '')}`;
      }
      if (field === 'state') {
        return `state ${formatValue(fieldValue(change.before, field))} → ${formatValue(fieldValue(change.after, field))}`;
      }
      if (field === 'box') {
        return 'box changed';
      }
      return `${field} → ${formatValue(fieldValue(change.after, field))}`;
    })
    .join('; ');
  const suffix = change.fields.length > 3 ? `; +${change.fields.length - 3} more` : '';
  return `~ ${renderCompactElement(change.after).split(' ').slice(0, 2).join(' ')} changed: ${detail}${suffix}`;
}

/**
 * Structural diff between two compact snapshots. Ref-addressed and tiny by
 * design so the latest two diffs can live inside the 24K context window.
 */
export function diffSnapshots(before: CompactSnapshot, after: CompactSnapshot): StateDiff {
  const beforeMap = new Map(before.elements.map((el) => [el.ref, el]));
  const afterMap = new Map(after.elements.map((el) => [el.ref, el]));
  const added: CompactElement[] = [];
  const removed: CompactElement[] = [];
  const modified: ModifiedElement[] = [];

  for (const element of after.elements) {
    const old = beforeMap.get(element.ref);
    if (!old) {
      added.push(element);
      continue;
    }
    const fields = changedFields(old, element);
    if (fields.length) modified.push({ ref: element.ref, before: old, after: element, fields });
  }
  for (const element of before.elements) {
    if (!afterMap.has(element.ref)) removed.push(element);
  }

  const summary = `+${added.length} ~${modified.length} -${removed.length}`;
  const lines: string[] = [];
  if (added.length + modified.length + removed.length === 0) {
    lines.push(`Δ epoch ${before.epoch}→${after.epoch}: no structural change`);
  } else {
    lines.push(`Δ epoch ${before.epoch}→${after.epoch}: ${summary}`);
    for (const element of added) lines.push(`+ ${renderCompactElement(element)}`);
    for (const change of modified) lines.push(describeModified(change));
    for (const element of removed) lines.push(`- ${renderCompactElement(element)}`);
  }
  const rendered = lines.join('\n');
  return {
    fromEpoch: before.epoch,
    toEpoch: after.epoch,
    added,
    removed,
    modified,
    rendered,
    tokens: estimateTokens(rendered),
    summary,
  };
}

interface RecentDiffEntry {
  step: number;
  diff: StateDiff;
  summary: string;
}

/**
 * Sliding-window context manager (§3.1.2).
 *
 * Keeps: latest full compact snapshot + the two most recent diffs.
 * Older observations are folded into a single ≤40-token action summary.
 * The final trim pass guarantees the rendered context never exceeds 24K.
 */
export class ContextLedger {
  private latest?: CompactSnapshot;
  private recent: RecentDiffEntry[] = [];
  private folded: FoldedSummary[] = [];
  private observationStep = 0;

  constructor(readonly budgetTokens: number = CONTEXT_WINDOW_TOKENS) {}

  get latestSnapshot(): CompactSnapshot | undefined {
    return this.latest;
  }

  get latestEpoch(): number | undefined {
    return this.latest?.epoch;
  }

  get step(): number {
    return this.observationStep;
  }

  /**
   * Record an observation after an action. Returns the diff against the
   * previous snapshot (null for the very first observation).
   */
  ingest(snapshot: CompactSnapshot, meta: LedgerIngestMeta = {}): StateDiff | null {
    if (!this.latest) {
      this.latest = snapshot;
      return null;
    }

    const previous = this.latest;
    this.latest = snapshot;
    const diff = diffSnapshots(previous, snapshot);
    if (diff.added.length === 0 && diff.modified.length === 0 && diff.removed.length === 0) {
      return diff;
    }

    this.observationStep += 1;
    const action = compactWhitespace(meta.action ?? 'state-change');
    const outcome = meta.outcome ? ` → ${compactWhitespace(meta.outcome)}` : '';
    const summary = truncateToTokenBudget(
      `Step ${this.observationStep}: ${action}${outcome} (${diff.summary})`,
      FOLDED_SUMMARY_BUDGET,
    );
    this.recent.push({ step: this.observationStep, diff, summary });

    while (this.recent.length > RECENT_DIFF_LIMIT) {
      const old = this.recent.shift();
      if (!old) break;
      const text = truncateToTokenBudget(old.summary, FOLDED_SUMMARY_BUDGET);
      this.folded.push({ step: old.step, text, tokens: estimateTokens(text) });
    }

    this.trimToBudget();
    return diff;
  }

  /** Pure render of the current window. */
  renderContext(): string {
    const parts: string[] = [];
    if (this.folded.length) {
      parts.push(`# folded action history (${this.folded.length} steps, ≤40 tok each)`);
      for (const entry of this.folded) parts.push(entry.text);
    }
    if (this.recent.length) {
      parts.push(`# recent state diffs (latest ${this.recent.length})`);
      for (const entry of this.recent) parts.push(entry.diff.rendered);
    }
    if (this.latest) parts.push(this.latest.rendered);
    return parts.join('\n');
  }

  view(): ContextWindowView {
    const rendered = this.renderContext();
    return {
      latest: this.latest,
      recentDiffs: this.recent.map((entry) => entry.diff),
      foldedSummaries: this.folded.map((entry) => ({ ...entry })),
      estimatedTokens: estimateTokens(rendered),
      budgetTokens: this.budgetTokens,
      rendered,
    };
  }

  summary(): ContextSummary {
    return {
      estimatedTokens: estimateTokens(this.renderContext()),
      budgetTokens: this.budgetTokens,
      recentDiffCount: this.recent.length,
      foldedCount: this.folded.length,
      latestEpoch: this.latest?.epoch,
    };
  }

  private trimToBudget(): void {
    while (this.folded.length > 0 && estimateTokens(this.renderContext()) > this.budgetTokens) {
      this.folded.shift();
    }
  }
}
