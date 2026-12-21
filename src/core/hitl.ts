import {
  CAPTCHA_PATTERN,
  HIGH_RISK_PATTERN,
  PASSWORD_PATTERN,
  SENSITIVE_PATH_PATTERN,
} from '../constants.js';
import type {
  ActionStep,
  HitlBlock,
  HitlTriggerCode,
  RawElement,
  RawObservation,
  Ref,
} from '../types.js';
import { findRawElement } from './preflight.js';

export interface HitlCandidate {
  code: HitlTriggerCode;
  reason: string;
  ref?: Ref;
  label?: string;
  suggestedHumanAction: string;
}

function visibleElements(observation: RawObservation): RawElement[] {
  return observation.elements.filter((element) => !element.hidden);
}

function elementText(element: RawElement): string {
  const attributes = element.attributes ?? {};
  return [
    element.name ?? '',
    element.role,
    element.inputType ?? '',
    ...Object.values(attributes).filter((value) => typeof value === 'string'),
  ].join(' ');
}

function isCaptchaElement(element: RawElement): boolean {
  return CAPTCHA_PATTERN.test(elementText(element));
}

function isPasswordElement(element: RawElement): boolean {
  return (
    element.inputType?.toLowerCase() === 'password' ||
    PASSWORD_PATTERN.test(element.name ?? '') ||
    element.attributes?.type === 'password'
  );
}

function captchaLabels(element: RawElement): string {
  return element.name?.trim() || `${element.role} ${element.ref}`;
}

/**
 * Deterministic feature probes for the execution-layer hard gate (§3.4).
 * Ordered from environment-visible blockers to action-side risk semantics.
 */
export function detectHitlCandidates(
  observation: RawObservation,
  steps: ActionStep[],
): HitlCandidate[] {
  const candidates: HitlCandidate[] = [];
  const visible = visibleElements(observation);

  for (const element of visible) {
    if (isCaptchaElement(element)) {
      candidates.push({
        code: 'CAPTCHA',
        ref: element.ref,
        label: captchaLabels(element),
        reason: `human-verification control detected: ${captchaLabels(element)}`,
        suggestedHumanAction: '完成人机验证后点击 Resume；无法通过请选择 Abort。',
      });
    }
  }

  for (const element of visible) {
    if (isPasswordElement(element)) {
      candidates.push({
        code: 'PASSWORD',
        ref: element.ref,
        label: captchaLabels(element),
        reason: `credential field (type=password) detected: ${captchaLabels(element)}`,
        suggestedHumanAction: '请人工输入凭据并完成登录，确认页面已继续后点击 Resume。',
      });
    }
  }

  for (const step of steps) {
    const target = findRawElement(observation, step.ref);
    const label = target?.name ?? step.ref;
    if (target?.highRisk || HIGH_RISK_PATTERN.test(`${label} ${target ? elementText(target) : ''}`)) {
      candidates.push({
        code: 'HIGH_RISK_ACTION',
        ref: step.ref,
        label,
        reason: `high-risk write semantics detected on ${label}: ${step.op}`,
        suggestedHumanAction: '核对金额、收件人或删除范围后，由人确认继续或中止。',
      });
    }
    if (typeof step.value === 'string' && SENSITIVE_PATH_PATTERN.test(step.value)) {
      candidates.push({
        code: 'SENSITIVE_PATH',
        reason: `sensitive system path in value for ${step.ref}: ${step.value}`,
        ref: step.ref,
        label,
        suggestedHumanAction: '确认该路径的写入权限与必要性；不允许越权修改系统目录。',
      });
    }
  }
  return candidates;
}

function sameCandidate(block: HitlBlock, candidate: HitlCandidate): boolean {
  return block.code === candidate.code && (block.ref ?? '') === (candidate.ref ?? '');
}

export interface HitlAssessOptions {
  /** A block that was just approved by a human for the current resumed batch. */
  ignoreBlock?: HitlBlock;
}

/**
 * Execution-layer hard state machine. The model cannot pass a bypass flag:
 * the engine calls this gate before any side-effecting batch, and while a block
 * is active only `resume_hitl` is permitted.
 */
export class HitlGate {
  private activeBlock?: HitlBlock;
  private sequence = 0;

  get block(): HitlBlock | undefined {
    return this.activeBlock;
  }

  isWaiting(): boolean {
    return this.activeBlock !== undefined;
  }

  assess(
    observation: RawObservation,
    steps: ActionStep[],
    options: HitlAssessOptions = {},
  ): HitlBlock | null {
    if (this.activeBlock) return this.activeBlock;
    const candidates = detectHitlCandidates(observation, steps);
    if (options.ignoreBlock) {
      const index = candidates.findIndex((candidate) => sameCandidate(options.ignoreBlock as HitlBlock, candidate));
      if (index >= 0) candidates.splice(index, 1);
    }
    const candidate = candidates[0];
    if (!candidate) return null;
    this.sequence += 1;
    const block: HitlBlock = {
      id: `hitl-${this.sequence}`,
      code: candidate.code,
      reason: candidate.reason,
      ref: candidate.ref,
      label: candidate.label,
      suggestedHumanAction: candidate.suggestedHumanAction,
      snapshotEpoch: observation.epoch,
    };
    this.activeBlock = block;
    return block;
  }

  /** Model-initiated `request_human_takeover`; still subject to the same gate. */
  requestFromModel(reason: string, epoch: number): HitlBlock {
    if (this.activeBlock) return this.activeBlock;
    this.sequence += 1;
    const block: HitlBlock = {
      id: `hitl-${this.sequence}`,
      code: 'MODEL_REQUEST',
      reason: reason.trim() || 'model requested human takeover',
      suggestedHumanAction: '请人工确认当前任务与屏幕状态，然后选择 Resume 或 Abort。',
      snapshotEpoch: epoch,
    };
    this.activeBlock = block;
    return block;
  }

  /**
   * Re-observe after a human said Resume. A CAPTCHA or password blocker must
   * actually be cleared before execution may continue. Higher-level approvals
   * (high-risk actions / model request) are cleared by the human decision.
   */
  stillBlocking(block: HitlBlock, observation: RawObservation): string | null {
    if (block.code === 'CAPTCHA') {
      const remaining = visibleElements(observation).find(isCaptchaElement);
      return remaining ? `CAPTCHA still present at ${remaining.ref}: ${captchaLabels(remaining)}` : null;
    }
    if (block.code === 'PASSWORD') {
      const remaining = visibleElements(observation).find(isPasswordElement);
      return remaining ? `password field still present at ${remaining.ref}: ${captchaLabels(remaining)}` : null;
    }
    return null;
  }

  clear(blockId?: string): void {
    if (!blockId || this.activeBlock?.id === blockId) this.activeBlock = undefined;
  }

  reset(): void {
    this.activeBlock = undefined;
    this.sequence = 0;
  }
}
