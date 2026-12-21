import type {
  ActionStep,
  NetworkEvent,
  PixelFrame,
  PreflightResult,
  RawElement,
  RawObservation,
  Ref,
  VerificationCode,
  VerificationLayerStatus,
  VerificationReceipt,
} from '../types.js';

export const PIXEL_MSE_THRESHOLD = 1.0;

function getElement(observation: RawObservation, ref: Ref): RawElement | undefined {
  return observation.elements.find((element) => element.ref === ref);
}

/** Mean squared error over two equal-sized grayscale [0..255] frames. */
export function pixelMse(before: PixelFrame, after: PixelFrame): number {
  if (before.width !== after.width || before.height !== after.height) {
    throw new Error('pixelMse: frame dimensions differ');
  }
  if (before.gray.length !== after.gray.length) {
    throw new Error('pixelMse: frame buffers differ in length');
  }
  if (before.gray.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < before.gray.length; i += 1) {
    const diff = (before.gray[i] ?? 0) - (after.gray[i] ?? 0);
    sum += diff * diff;
  }
  return sum / before.gray.length;
}

function networkErrorMessage(event: NetworkEvent): string | undefined {
  const where = `${event.method ?? 'REQUEST'} ${event.url}`;
  if (event.status >= 400) return `${where} returned HTTP ${event.status}`;
  if (event.ok === false) return `${where} was marked failed by the adapter`;
  if (event.body && typeof event.body === 'object') {
    const body = event.body as Record<string, unknown>;
    if (body.success === false || body.ok === false) return `${where} returned business error JSON`;
    if (typeof body.error === 'string' && body.error.length > 0) {
      return `${where} returned error JSON: ${body.error}`;
    }
    if (body.error && typeof body.error === 'object') return `${where} returned error JSON`;
  }
  return undefined;
}

function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

function rawValue(element: RawElement | undefined): string {
  return element?.value ?? '';
}

/**
 * Material difference ignores focus-only changes. It is used for click/toggle
 * verification where any real DOM change is evidence that something happened.
 */
export function materialChanges(before: RawObservation, after: RawObservation): Ref[] {
  const beforeMap = new Map(before.elements.map((element) => [element.ref, element]));
  const afterMap = new Map(after.elements.map((element) => [element.ref, element]));
  const changed: Ref[] = [];

  for (const ref of new Set([...beforeMap.keys(), ...afterMap.keys()])) {
    const old = beforeMap.get(ref);
    const next = afterMap.get(ref);
    if (!old || !next) {
      changed.push(ref);
      continue;
    }
    const fields: (keyof RawElement)[] = [
      'role',
      'name',
      'value',
      'checked',
      'enabled',
      'readonly',
      'required',
      'badge',
      'hidden',
      'occludedBy',
      'topmost',
      'inputType',
      'visual',
      'iconOnly',
      'box',
      'region',
    ];
    if (fields.some((field) => JSON.stringify(old[field]) !== JSON.stringify(next[field]))) {
      changed.push(ref);
    }
  }
  return changed;
}

export interface VerifyOptions {
  /** L0 preflight result from before the action. */
  preflight?: PreflightResult;
}

/**
 * Cross-layer post-action verifier (§3.3).
 *
 * L0  — preflight result (occlusion / enabled / epoch) supplied by caller.
 * L1  — structure + network: value read-back, DOM/URL mutation, XHR status and
 *       business error JSON.
 * L2  — local pixel difference for Canvas/self-drawn targets when frames are
 *       present on both observations.
 *
 * A write is only VERIFIED if an observable post-condition is true. A method
 * returning without an error is never accepted as proof of success.
 */
export function verifyAction(
  step: ActionStep,
  before: RawObservation,
  after: RawObservation,
  options: VerifyOptions = {},
): VerificationReceipt {
  const l0: VerificationLayerStatus = options.preflight
    ? options.preflight.ok
      ? 'PASS'
      : 'FAIL'
    : 'SKIPPED';
  const layers: VerificationReceipt['layers'] = { L0: l0, L1: 'SKIPPED', L2: 'SKIPPED' };
  const diagnostics: string[] = [];
  const evidence: VerificationReceipt['evidence'] = {};

  const base = { step, layers, diagnostics, evidence, epochBefore: before.epoch, epochAfter: after.epoch };

  if (options.preflight && !options.preflight.ok) {
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'L0_BLOCKED',
      detail: `L0 rejected the step before execution: ${options.preflight.code ?? 'BLOCKED'} — ${options.preflight.message ?? ''}`,
    };
  }

  const oldElement = getElement(before, step.ref);
  const newElement = getElement(after, step.ref);
  if (!newElement && !(step.op === 'click' && oldElement && before.url !== after.url)) {
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'ELEMENT_DISAPPEARED',
      detail: `target ${step.ref} disappeared after ${step.op}; take a new snapshot before continuing`,
      diagnostics: ['target ref is no longer in the post-action snapshot'],
    };
  }

  const networkEvents = after.network ?? [];
  const networkErrors = networkEvents
    .map((event) => networkErrorMessage(event))
    .filter((message): message is string => Boolean(message));
  evidence.networkStatuses = networkEvents.map((event) => event.status);
  evidence.urlChanged = before.url !== after.url;

  const pixelBefore = before.pixels?.[step.ref];
  const pixelAfter = after.pixels?.[step.ref];
  if (pixelBefore && pixelAfter) {
    try {
      evidence.pixelMse = Math.round(pixelMse(pixelBefore, pixelAfter) * 1000) / 1000;
    } catch (error) {
      diagnostics.push(`L2 pixel probe unavailable: ${(error as Error).message}`);
    }
  }

  if (step.op === 'fill' || step.op === 'select') {
    const expected = step.value ?? '';
    const actual = rawValue(newElement);
    evidence.expectedValue = expected;
    evidence.value = actual;
    if (actual === expected) {
      layers.L1 = 'PASS';
      return { ...base, status: 'VERIFIED', code: 'VALUE_VERIFIED', detail: `value read-back matched ${JSON.stringify(expected)}` };
    }
    layers.L1 = 'FAIL';
    const hint = step.op === 'fill' ? '建议切换逐字符键入模式。' : '请重新选择选项后再核验。';
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'VALUE_MISMATCH',
      detail: `回读值 ${JSON.stringify(actual)} ≠ 期望 ${JSON.stringify(expected)}。${hint}`,
      diagnostics: [`${step.op} on ${step.ref} left value ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`],
    };
  }

  if (step.op === 'check' || step.op === 'uncheck') {
    const expected = step.op === 'check';
    if (newElement?.checked === expected) {
      layers.L1 = 'PASS';
      return { ...base, status: 'VERIFIED', code: 'CHECKBOX_VERIFIED', detail: `checked state read-back = ${expected}` };
    }
    layers.L1 = 'FAIL';
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'CHECKBOX_MISMATCH',
      detail: `checked state is ${String(newElement?.checked)}; expected ${String(expected)}`,
      diagnostics: [`${step.ref} checked=${String(newElement?.checked)} did not match the ${step.op} intent`],
    };
  }

  // click
  if (networkErrors.length > 0) {
    layers.L1 = 'FAIL';
    diagnostics.push(...networkErrors);
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'NETWORK_ERROR',
      detail: `动作后收到错误回执：${networkErrors[0]} — 不应假定提交成功`,
    };
  }

  let changedRefs = materialChanges(before, after);
  if (before.strictClickEvidence) {
    const controls = String(oldElement?.attributes?.controls ?? '').split(/\s+/).filter(Boolean);
    const previous = new Map(before.elements.map(el => [el.ref, el]));
    const changes = new Set(changedRefs);
    changedRefs = after.elements.filter(element => {
      const prev = previous.get(element.ref);
      if (!prev && ['dialog', 'alertdialog', 'menu', 'listbox'].includes(element.role)) return true;
      if (controls.includes(String(element.attributes?.id)) && changes.has(element.ref)) return true;
      if (!prev || element.ref !== step.ref) return false;
      return prev.checked !== element.checked || prev.value !== element.value ||
        prev.attributes?.expanded !== element.attributes?.expanded ||
        prev.attributes?.pressed !== element.attributes?.pressed;
    }).map(element => element.ref);
  }
  evidence.changedRefs = changedRefs;
  const networkSuccess = networkEvents.some((event) => isSuccessStatus(event.status) && !networkErrorMessage(event));
  const structuralOrNetwork = Boolean(evidence.urlChanged) || changedRefs.length > 0 || networkSuccess;
  layers.L1 = structuralOrNetwork ? 'PASS' : 'FAIL';

  const pixelChanged = evidence.pixelMse !== undefined && evidence.pixelMse > PIXEL_MSE_THRESHOLD;
  if (evidence.pixelMse !== undefined) layers.L2 = pixelChanged ? 'PASS' : 'FAIL';

  if (structuralOrNetwork || pixelChanged) {
    const code: VerificationCode = networkSuccess
      ? 'NETWORK_VERIFIED'
      : pixelChanged && !structuralOrNetwork
        ? 'PIXEL_VERIFIED'
        : 'EFFECT_VERIFIED';
    const bits: string[] = [];
    if (evidence.urlChanged) bits.push('URL changed');
    if (changedRefs.length) bits.push(`${changedRefs.length} ref(s) changed`);
    if (networkSuccess) bits.push('HTTP 2xx received');
    if (pixelChanged) bits.push(`ROI MSE=${evidence.pixelMse}`);
    return { ...base, status: 'VERIFIED', code, detail: `可观察回执：${bits.join(' + ')}` };
  }

  if (evidence.pixelMse !== undefined) {
    layers.L1 = 'FAIL';
    layers.L2 = 'FAIL';
    return {
      ...base,
      status: 'UNVERIFIED_NO_EFFECT',
      code: 'PIXEL_UNCHANGED',
      detail: `ROI 像素差分 ${evidence.pixelMse} 低于阈值 ${PIXEL_MSE_THRESHOLD}；未观察到结构或网络变化`,
    };
  }

  layers.L1 = 'FAIL';
  return {
    ...base,
    status: 'UNVERIFIED_NO_EFFECT',
    code: 'NO_EFFECT',
    detail: `点击 ${step.ref} 后未观察到 URL、网络事件、结构变化或像素差分；不要假定操作成功`,
    diagnostics: ['no URL change, XHR/Fetch event, DOM/UIA mutation or ROI pixel delta after click'],
  };
}
