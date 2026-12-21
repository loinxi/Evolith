import {
  ACTIONABLE_ROLES,
  CHECKABLE_ROLES,
  EDITABLE_ROLES,
  SELECTABLE_ROLES,
} from '../constants.js';
import type {
  ActionOp,
  ActionStep,
  CompactSnapshot,
  PreflightErrorCode,
  PreflightResult,
  RawElement,
  RawObservation,
  Ref,
} from '../types.js';

const OPS = new Set<ActionOp>(['click', 'fill', 'select', 'check', 'uncheck']);

function result(ok: boolean, start: number, code?: PreflightErrorCode, message?: string): PreflightResult {
  return {
    ok,
    ...(code ? { code } : {}),
    ...(message ? { message } : {}),
    durationMs: Math.round((performance.now() - start) * 1000) / 1000,
  };
}

export function findRawElement(observation: RawObservation, ref: Ref): RawElement | undefined {
  return observation.elements.find((element) => element.ref === ref);
}

function roleAllowed(op: ActionOp, role: string): boolean {
  const normalized = role.toLowerCase();
  switch (op) {
    case 'click':
      return ACTIONABLE_ROLES.has(normalized);
    case 'fill':
      return EDITABLE_ROLES.has(normalized);
    case 'select':
      return SELECTABLE_ROLES.has(normalized);
    case 'check':
    case 'uncheck':
      return CHECKABLE_ROLES.has(normalized);
  }
}

function outOfViewport(element: RawElement, observation: RawObservation): boolean {
  if (!element.box) return false;
  const centerX = element.box.x + element.box.width / 2;
  const centerY = element.box.y + element.box.height / 2;
  const { width, height } = observation.viewport;
  return centerX < 0 || centerY < 0 || centerX > width || centerY > height;
}

/**
 * Synchronous L0 pre-flight guard (§3.3, §3.1.3).
 *
 * Cheap, deterministic checks only: target alive and from the expected epoch,
 * enabled/readonly, operation eligibility, top-layer hit and viewport centre.
 * No model call, no screenshots.
 */
export function preflightStep(
  step: ActionStep,
  observation: RawObservation,
  options: { expectedEpoch?: number } = {},
): PreflightResult {
  const start = performance.now();
  if (!step || typeof step !== 'object' || !OPS.has(step.op) || typeof step.ref !== 'string' || !step.ref) {
    return result(false, start, 'INVALID_STEP', 'step must be { op: click|fill|select|check|uncheck, ref }');
  }
  if ((step.op === 'fill' || step.op === 'select') && typeof step.value !== 'string') {
    return result(false, start, 'INVALID_STEP', `${step.op} requires a string value`);
  }
  if (options.expectedEpoch !== undefined && options.expectedEpoch !== observation.epoch) {
    return result(
      false,
      start,
      'STALE_REF',
      `ref_epoch ${options.expectedEpoch} is stale (current epoch ${observation.epoch}); call observe again`,
    );
  }

  const element = findRawElement(observation, step.ref);
  if (!element) {
    return result(false, start, 'STALE_REF', `target ${step.ref} no longer exists in epoch ${observation.epoch}`);
  }
  if (element.hidden) {
    return result(false, start, 'OUT_OF_VIEWPORT', `target ${step.ref} is hidden`);
  }
  if (element.enabled === false) {
    return result(false, start, 'DISABLED', `target ${step.ref} is disabled`);
  }
  if (step.op !== 'click' && element.readonly === true) {
    return result(false, start, 'READONLY', `target ${step.ref} is readonly`);
  }
  if (!roleAllowed(step.op, element.role)) {
    return result(
      false,
      start,
      'NOT_ACTIONABLE',
      `${step.ref} (role=${element.role}) does not support ${step.op}`,
    );
  }
  if (element.occludedBy) {
    return result(false, start, 'OCCLUDED', `target ${step.ref} is occluded by ${element.occludedBy}`);
  }
  if (element.topmost === false) {
    return result(false, start, 'OCCLUDED', `elementFromPoint at ${step.ref} does not reach the target`);
  }
  if (outOfViewport(element, observation)) {
    return result(false, start, 'OUT_OF_VIEWPORT', `target ${step.ref} centre is outside the viewport`);
  }
  return result(true, start);
}

const BLOCKER_ROLES = new Set(['dialog', 'alertdialog', 'alert', 'menu', 'listbox']);

/**
 * Detect an unexpected mid-batch UI mutation that should stop a speculative
 * batch at its current boundary. Adapter-level interruption hints are handled
 * by the engine directly; this is the structural fallback.
 */
export function detectInterruption(
  before: CompactSnapshot,
  after: CompactSnapshot,
): string | null {
  const beforeRefs = new Set(before.elements.map((element) => element.ref));
  const newBlockers = after.elements.filter(
    (element) => !beforeRefs.has(element.ref) && BLOCKER_ROLES.has(element.role.toLowerCase()),
  );
  if (newBlockers.length) {
    const blocker = newBlockers[0];
    return `${blocker.role} appeared during batch: ${blocker.name ?? blocker.ref}`;
  }
  return null;
}

export function formatStep(step: ActionStep): string {
  if (step.op === 'fill' || step.op === 'select') {
    const value = step.value === undefined ? '' : JSON.stringify(step.value);
    return `${step.op}(${step.ref}, ${value})`;
  }
  return `${step.op}(${step.ref})`;
}

export function formatSteps(steps: ActionStep[]): string {
  return steps.map(formatStep).join(', ');
}
