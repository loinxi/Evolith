import {
  ROI_IMAGE_TOKEN_RANGE,
  ROI_MAX_LONG_EDGE,
  ROI_MIN_LONG_EDGE,
} from '../constants.js';
import type { Box, Viewport } from '../types.js';

export interface RoiOptions {
  padding?: number;
  minLongEdge?: number;
  maxLongEdge?: number;
}

export interface RoiCrop extends Box {
  /** Long edge of the crop before viewport clamping (px). */
  longEdge: number;
  /** Scale applied to the target/source area to reach the crop. */
  scale: number;
  /** Heuristic image-token estimate, NOT an encoded image token count. */
  estimatedImageTokens: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** Physical pixels after multiplying by the supplied device pixel ratio. */
  deviceX: number;
  deviceY: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Bounded ROI crop for the sparse vision channel (§3.2).
 * The long edge is constrained to 448–768 px; when the target is larger it is
 * scaled down, when smaller the crop is padded. Coordinates stay in logical
 * viewport/DIP pixels; multiply by DPR only at the adapter boundary.
 */
export function computeRoi(
  target: Box,
  viewport: Viewport,
  options: RoiOptions = {},
): RoiCrop {
  const rawLong = Math.max(target.width, target.height);
  if (!Number.isFinite(rawLong) || rawLong <= 0) {
    throw new Error('computeRoi: target box must have a positive area');
  }
  const padding = options.padding ?? 24;
  const minLong = options.minLongEdge ?? ROI_MIN_LONG_EDGE;
  const maxLong = options.maxLongEdge ?? ROI_MAX_LONG_EDGE;
  const maxViewportLong = Math.max(viewport.width, viewport.height);
  const desiredLong = Math.min(
    clamp(rawLong + padding * 2, minLong, maxLong),
    maxViewportLong,
  );
  const scale = desiredLong / rawLong;

  const width = Math.min(target.width * scale, viewport.width);
  const height = Math.min(target.height * scale, viewport.height);
  const centerX = target.x + target.width / 2;
  const centerY = target.y + target.height / 2;

  let x = centerX - width / 2;
  let y = centerY - height / 2;
  x = clamp(x, 0, Math.max(0, viewport.width - width));
  y = clamp(y, 0, Math.max(0, viewport.height - height));

  const actualLongEdge = Math.max(width, height);
  const estimatedImageTokens = Math.round(
    clamp(
      ROI_IMAGE_TOKEN_RANGE.min +
        ((actualLongEdge - minLong) / Math.max(1, maxLong - minLong)) *
          (ROI_IMAGE_TOKEN_RANGE.max - ROI_IMAGE_TOKEN_RANGE.min),
      ROI_IMAGE_TOKEN_RANGE.min,
      ROI_IMAGE_TOKEN_RANGE.max,
    ),
  );

  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
    longEdge: Math.round(actualLongEdge),
    scale: Math.round(scale * 10_000) / 10_000,
    estimatedImageTokens,
  };
}

/** Convert a VLM [0, 1000] coordinate inside an ROI to viewport/DIP pixels. */
export function normalizedToScreen(
  point: NormalizedPoint,
  roi: RoiCrop,
  devicePixelRatio = 1,
): ScreenPoint {
  const nx = clamp(point.x, 0, 1000);
  const ny = clamp(point.y, 0, 1000);
  const x = roi.x + (nx / 1000) * roi.width;
  const y = roi.y + (ny / 1000) * roi.height;
  return { x, y, deviceX: x * devicePixelRatio, deviceY: y * devicePixelRatio };
}

export function screenToNormalized(
  point: { x: number; y: number },
  roi: RoiCrop,
): NormalizedPoint {
  return {
    x: clamp(((point.x - roi.x) / roi.width) * 1000, 0, 1000),
    y: clamp(((point.y - roi.y) / roi.height) * 1000, 0, 1000),
  };
}

/**
 * Session-scoped coordinate cache for repeated toolbar glyphs and static
 * icon layouts. Keys are intentionally caller-defined (e.g. targetRef+query).
 */
export class RoiCoordinateCache {
  private readonly entries = new Map<string, NormalizedPoint>();

  get(key: string): NormalizedPoint | undefined {
    const value = this.entries.get(key);
    return value ? { ...value } : undefined;
  }

  set(key: string, point: NormalizedPoint): void {
    this.entries.set(key, { ...point });
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}
