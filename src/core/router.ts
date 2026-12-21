import {
  T2_MAX_INTERACTIVE,
  T2_MIN_AREA,
  T3_CONSECUTIVE_FAILURES,
  VISUAL_ROLES,
} from '../constants.js';
import type {
  CompactSnapshot,
  RawObservation,
  Ref,
  VisionRoute,
  VisionTrigger,
} from '../types.js';

export interface RouteOptions {
  /** T4: the model explicitly called inspect_roi. */
  explicit?: boolean;
  targetRef?: Ref;
}

/**
 * Deterministic sparse-vision router (§3.2).
 *
 * Visual models never run in the normal loop. The router is a pure state
 * machine over observable facts and returns a traceable T1–T4 trigger list.
 */
export class SparseVisionRouter {
  private readonly failures = new Map<Ref, number>();

  recordVerificationFailure(ref: Ref): number {
    const next = (this.failures.get(ref) ?? 0) + 1;
    this.failures.set(ref, next);
    return next;
  }

  recordVerificationSuccess(ref: Ref): void {
    this.failures.delete(ref);
  }

  failureCount(ref: Ref): number {
    return this.failures.get(ref) ?? 0;
  }

  reset(): void {
    this.failures.clear();
  }

  evaluate(
    raw: RawObservation,
    snapshot: CompactSnapshot,
    options: RouteOptions = {},
  ): VisionRoute {
    const triggers: VisionTrigger[] = [];
    const visible = raw.elements.filter((element) => !element.hidden);

    // T1 — explicit visual container or a pure icon control cluster.
    const visualRefs = visible
      .filter((element) => {
        const role = element.role.trim().toLowerCase();
        return Boolean(element.visual) || VISUAL_ROLES.has(role) || Boolean(element.iconOnly);
      })
      .map((element) => element.ref);
    if (visualRefs.length > 0) {
      triggers.push({
        code: 'T1',
        refs: [...new Set(visualRefs)],
        reason: 'canvas / webgl / svg / unnamed icon control found',
      });
    }

    // T2 — a large active surface with fewer than 3 actionable nodes.
    const area = raw.activeWindow ?? raw.viewport;
    const interactive = snapshot.stats.interactiveCount;
    if (
      area.width > T2_MIN_AREA.width &&
      area.height > T2_MIN_AREA.height &&
      interactive < T2_MAX_INTERACTIVE
    ) {
      triggers.push({
        code: 'T2',
        refs: [],
        reason: `${area.width}x${area.height} window exposes only ${interactive} actionable nodes (<${T2_MAX_INTERACTIVE})`,
      });
    }

    // T3 — repeated post-action verification failures for the same target.
    const failedRefs = visible
      .map((element) => element.ref)
      .filter((ref) => (this.failures.get(ref) ?? 0) >= T3_CONSECUTIVE_FAILURES);
    if (failedRefs.length > 0) {
      triggers.push({
        code: 'T3',
        refs: [...new Set(failedRefs)],
        reason: `post-action verification failed ${T3_CONSECUTIVE_FAILURES}+ times for ${failedRefs.join(', ')}`,
      });
    }

    // T4 — explicit model request through inspect_roi.
    if (options.explicit) {
      triggers.push({
        code: 'T4',
        refs: options.targetRef ? [options.targetRef] : [],
        reason: 'model explicitly requested a local ROI inspection',
      });
    }

    return {
      shouldInspect: triggers.length > 0,
      triggers,
      reason:
        triggers.length > 0
          ? triggers.map((trigger) => `${trigger.code}: ${trigger.reason}`).join(' | ')
          : 'structured fast-path: no sparse-vision trigger fired',
    };
  }
}
