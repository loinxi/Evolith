import {
  ACTIONABLE_ROLES,
  DEFAULT_SNAPSHOT_BUDGET,
  PRUNABLE_ROLES,
  VISUAL_ROLES,
} from '../constants.js';
import type {
  Box,
  CompactElement,
  CompactSnapshot,
  CompileOptions,
  RawElement,
  RawObservation,
  SkeletonRegion,
  SnapshotStats,
  SnapshotView,
} from '../types.js';
import { clipText, compactWhitespace, estimateTokens } from './tokens.js';

const SEMANTIC_KEEP_ROLES = new Set(['heading', 'status', 'alert', 'dialog', 'alertdialog']);

export function isActionableRole(role: string): boolean {
  return ACTIONABLE_ROLES.has(role.toLowerCase());
}

function normalizedRole(element: RawElement): string {
  return element.role.trim().toLowerCase();
}

/**
 * The "structured" keep rule from §3.1:
 * keep interactive controls, short semantic landmarks, badges and visual
 * blind-spot containers; prune layout nodes, hidden nodes and prose.
 */
export function shouldKeepElement(element: RawElement): boolean {
  if (element.hidden) return false;
  if (element.keep) return true;
  const role = normalizedRole(element);
  if (ACTIONABLE_ROLES.has(role) || VISUAL_ROLES.has(role)) return true;
  if (element.visual || element.iconOnly || element.badge !== undefined || element.highRisk) {
    return true;
  }
  if (SEMANTIC_KEEP_ROLES.has(role)) return true;
  if (PRUNABLE_ROLES.has(role)) return false;
  return false;
}

function normalizeBox(box?: Box): Box | undefined {
  if (!box) return undefined;
  if (![box.x, box.y, box.width, box.height].every(Number.isFinite)) return undefined;
  if (box.width <= 0 || box.height <= 0) return undefined;
  return {
    x: Math.round(box.x * 100) / 100,
    y: Math.round(box.y * 100) / 100,
    width: Math.round(box.width * 100) / 100,
    height: Math.round(box.height * 100) / 100,
  };
}

function maskedValue(element: RawElement, value: string): string {
  if (element.inputType?.toLowerCase() === 'password') return value ? '••••••' : '';
  return value;
}

function buildState(element: RawElement): string[] {
  const state: string[] = [];
  if (element.enabled === false) state.push('disabled');
  if (element.readonly) state.push('readonly');
  if (element.required) state.push('required');
  if (element.checked === true) state.push('checked');
  if (element.focused) state.push('focused');
  if (element.occludedBy) state.push(`occluded:${element.occludedBy}`);
  else if (element.topmost === false) state.push('not-topmost');
  return state;
}

export function toCompactElement(raw: RawElement): CompactElement {
  const role = normalizedRole(raw);
  const element: CompactElement = {
    ref: raw.ref,
    role,
    region: raw.region ?? 'main',
  };
  if (raw.name !== undefined) element.name = clipText(raw.name, 140);
  if (raw.value !== undefined) element.value = clipText(maskedValue(raw, raw.value), 200);
  const box = normalizeBox(raw.box);
  if (box) element.box = box;
  if (raw.badge !== undefined) element.badge = clipText(raw.badge, 64);
  if (raw.visual !== undefined) element.visual = raw.visual;
  else if (VISUAL_ROLES.has(role)) element.visual = role;
  if (raw.iconOnly) element.iconOnly = true;
  if (raw.inputType !== undefined) element.inputType = raw.inputType.toLowerCase();
  const state = buildState(raw);
  if (state.length) element.state = state;
  return element;
}

function quoteValue(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}

export function renderCompactElement(element: CompactElement): string {
  const bits: string[] = [`[${element.ref}]`, element.role];
  if (element.name) bits.push(`"${quoteValue(element.name)}"`);
  else if (element.iconOnly) bits.push('(icon-only)');
  if (element.value !== undefined) bits.push(`val="${quoteValue(element.value)}"`);
  if (element.box) {
    bits.push(
      `[box=${element.box.x},${element.box.y},${element.box.width},${element.box.height}]`,
    );
  }
  if (element.visual && element.visual !== element.role) bits.push(`visual=${element.visual}`);
  if (element.iconOnly) bits.push('icon-only');
  if (element.inputType && element.inputType !== 'text') bits.push(`type=${element.inputType}`);
  if (element.badge !== undefined) bits.push(`badge="${quoteValue(element.badge)}"`);
  if (element.state?.length) bits.push(`state=${element.state.join(',')}`);
  return bits.join(' ');
}

function headerLine(
  epoch: number,
  view: SnapshotView,
  raw: RawObservation,
  extras: string[] = [],
): string {
  const viewport = `${raw.viewport.width}x${raw.viewport.height}`;
  const bits = [`epoch=${epoch}`, `view=${view}`, viewport];
  if (raw.url) bits.push(`url=${clipText(raw.url, 140)}`);
  if (raw.title) bits.push(`title="${quoteValue(clipText(raw.title, 100))}"`);
  if (raw.application) bits.push(`app="${quoteValue(clipText(raw.application, 70))}"`);
  if (extras.length) bits.push(...extras);
  return `# hybridact ${bits.join(' · ')}`;
}

function computeStats(
  rawCount: number,
  keptCount: number,
  interactiveCount: number,
  rendered: string,
  budget: number,
): SnapshotStats {
  return {
    rawElements: rawCount,
    keptElements: keptCount,
    prunedElements: Math.max(0, rawCount - keptCount),
    interactiveCount,
    estimatedTokens: estimateTokens(rendered),
    budgetTokens: budget,
  };
}

function renderCompact(raw: RawObservation, elements: CompactElement[], view: SnapshotView, region?: string): string {
  const interactive = elements.filter((el) => isActionableRole(el.role)).length;
  const extras = [`controls=${interactive}`, `elements=${elements.length}`];
  if (region) extras.push(`region=${region}`);
  const lines = [headerLine(raw.epoch, view, raw, extras)];
  for (const element of elements) lines.push(renderCompactElement(element));
  return lines.join('\n');
}

function buildSkeleton(raw: RawObservation, elements: CompactElement[]): SkeletonRegion[] {
  const groups = new Map<string, CompactElement[]>();
  for (const el of elements) {
    const key = el.region ?? 'main';
    const list = groups.get(key);
    if (list) list.push(el);
    else groups.set(key, [el]);
  }

  const regions: SkeletonRegion[] = [];
  for (const [region, list] of groups) {
    const tokenCount = estimateTokens(list.map(renderCompactElement).join('\n'));
    const interactive = list.filter((el) => isActionableRole(el.role)).length;
    const sample = list
      .filter((el) => isActionableRole(el.role) || el.visual || el.badge)
      .slice(0, 4)
      .map((el) => `${el.role}${el.name ? ` "${clipText(el.name, 24)}"` : ''}`)
      .join(' / ');
    regions.push({
      region,
      elements: list.length,
      interactive,
      tokens: tokenCount,
      sample: sample || '—',
    });
  }
  regions.sort((a, b) => b.tokens - a.tokens || a.region.localeCompare(b.region));
  return regions;
}

function renderSkeleton(raw: RawObservation, regions: SkeletonRegion[], budget: number): string {
  const lines = [
    headerLine(raw.epoch, 'skeleton', raw, [
      `regions=${regions.length}`,
      `budget=${budget}`,
      'hint=call observe(region="…") to drill down',
    ]),
  ];
  for (const region of regions) {
    lines.push(
      `[region:${region.region}] elements=${region.elements} interactive=${region.interactive} ≈${region.tokens}tok · ${region.sample}`,
    );
  }
  return lines.join('\n');
}

/**
 * Compile an adapter observation into the 24K-facing compact snapshot (§3.1).
 * Raw adapter data is never mutated.
 */
export function compileSnapshot(raw: RawObservation, options: CompileOptions = {}): CompactSnapshot {
  const budget = options.maxTokens ?? DEFAULT_SNAPSHOT_BUDGET;
  const visible = raw.elements.filter((el) => !el.hidden);
  const keptRaw = visible.filter(shouldKeepElement);
  const allCompact = keptRaw.map(toCompactElement);
  const requestedView = options.view ?? 'auto';

  let elements = allCompact;
  let view: SnapshotView = 'compact';
  let region = options.region;

  if (region) {
    elements = allCompact.filter((el) => el.region === region);
    view = 'drilldown';
  }

  const compactRendered = renderCompact(raw, elements, view, region);
  const compactTokens = estimateTokens(compactRendered);
  const interactiveCount = keptRaw.filter((el) => isActionableRole(el.role)).length;
  const shouldSkeleton =
    !region && (requestedView === 'skeleton' || (requestedView === 'auto' && compactTokens > budget));

  if (shouldSkeleton) {
    const regions = buildSkeleton(raw, allCompact);
    const rendered = renderSkeleton(raw, regions, budget);
    return {
      epoch: raw.epoch,
      url: raw.url,
      title: raw.title,
      application: raw.application,
      viewport: raw.viewport,
      elements: [],
      skeleton: regions,
      view: 'skeleton',
      stats: computeStats(raw.elements.length, allCompact.length, interactiveCount, rendered, budget),
      rendered,
    };
  }

  const snapshot: CompactSnapshot = {
    epoch: raw.epoch,
    url: raw.url,
    title: raw.title,
    application: raw.application,
    viewport: raw.viewport,
    elements,
    focusedRef: raw.focusedRef ?? null,
    view,
    stats: computeStats(raw.elements.length, elements.length, interactiveCount, compactRendered, budget),
    rendered: compactRendered,
  };
  if (region) snapshot.region = region;
  return snapshot;
}

/** Convenience helper used by tests that need just the text. */
export function compileToText(raw: RawObservation, options: CompileOptions = {}): string {
  return compileSnapshot(raw, options).rendered;
}
