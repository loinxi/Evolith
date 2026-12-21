import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RoiCoordinateCache,
  computeRoi,
  normalizedToScreen,
  screenToNormalized,
} from '../dist/index.js';

const viewport = { width: 1280, height: 800 };

test('ROI crop long edge is bounded to 448–768 px and inside the viewport', () => {
  const small = computeRoi({ x: 500, y: 300, width: 100, height: 40 }, viewport);
  assert.ok(small.longEdge >= 448 && small.longEdge <= 768);
  assert.ok(small.estimatedImageTokens >= 150 && small.estimatedImageTokens <= 350);
  assert.ok(small.x >= 0 && small.y >= 0);
  assert.ok(small.x + small.width <= viewport.width + 0.01);
  assert.ok(small.y + small.height <= viewport.height + 0.01);

  const big = computeRoi({ x: 100, y: 100, width: 1100, height: 600 }, viewport);
  assert.ok(big.longEdge <= 768);
  assert.ok(big.estimatedImageTokens <= 350);

  assert.throws(() => computeRoi({ x: 0, y: 0, width: 0, height: 0 }, viewport));
});

test('normalized [0,1000] VLM coordinates invert to screen/DIP and DPR pixels', () => {
  const roi = computeRoi({ x: 420, y: 180, width: 260, height: 32 }, viewport);
  const center = normalizedToScreen({ x: 500, y: 500 }, roi, 2);
  assert.ok(Math.abs(center.x - (roi.x + roi.width / 2)) < 0.001);
  assert.ok(Math.abs(center.y - (roi.y + roi.height / 2)) < 0.001);
  assert.equal(center.deviceX, center.x * 2);
  assert.equal(center.deviceY, center.y * 2);
  const roundtrip = screenToNormalized(center, roi);
  assert.ok(Math.abs(roundtrip.x - 500) < 0.001);
  assert.ok(Math.abs(roundtrip.y - 500) < 0.001);
  const clamped = normalizedToScreen({ x: 5000, y: -20 }, roi);
  assert.ok(clamped.x <= roi.x + roi.width);
  assert.ok(clamped.y >= roi.y);
});

test('session ROI coordinate cache is scoped and clone-safe', () => {
  const cache = new RoiCoordinateCache();
  cache.set('toolbar:zoom', { x: 123, y: 456 });
  const hit = cache.get('toolbar:zoom');
  assert.deepEqual(hit, { x: 123, y: 456 });
  hit.x = 0;
  assert.equal(cache.get('toolbar:zoom').x, 123);
  assert.equal(cache.size, 1);
  cache.delete('toolbar:zoom');
  assert.equal(cache.get('toolbar:zoom'), undefined);
  cache.set('a', { x: 1, y: 2 });
  cache.clear();
  assert.equal(cache.size, 0);
});
