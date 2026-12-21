import test from 'node:test';
import assert from 'node:assert/strict';
import { SparseVisionRouter, compileSnapshot } from '../dist/index.js';
import { VIEWPORT, el, raw } from './helpers.mjs';

function base(extra = []) {
  return raw([
    el('b1', 'button', '保存', { box: { x: 10, y: 10, width: 80, height: 30 } }),
    el('b2', 'button', '提交', { box: { x: 100, y: 10, width: 80, height: 30 } }),
    el('b3', 'link', '帮助', { box: { x: 190, y: 10, width: 80, height: 30 } }),
    ...extra,
  ]);
}

test('T1 fires for explicit visual containers and icon-only controls', () => {
  const input = base([
    el('chart', 'canvas', '周订单图', { box: { x: 10, y: 80, width: 400, height: 300 }, visual: 'canvas' }),
  ]);
  const snapshot = compileSnapshot(input);
  const route = new SparseVisionRouter().evaluate(input, snapshot);
  assert.equal(route.shouldInspect, true);
  assert.ok(route.triggers.some((trigger) => trigger.code === 'T1' && trigger.refs.includes('chart')));

  const iconInput = base([el('icon', 'button', undefined, { iconOnly: true, box: { x: 10, y: 90, width: 24, height: 24 } })]);
  const iconRoute = new SparseVisionRouter().evaluate(iconInput, compileSnapshot(iconInput));
  assert.ok(iconRoute.triggers.some((trigger) => trigger.code === 'T1' && trigger.refs.includes('icon')));
});

test('T2 fires for a large active surface with fewer than three actionable nodes', () => {
  const sparse = raw([el('only', 'button', '继续', { box: { x: 10, y: 10, width: 80, height: 30 } })], { viewport: VIEWPORT });
  const route = new SparseVisionRouter().evaluate(sparse, compileSnapshot(sparse));
  assert.ok(route.triggers.some((trigger) => trigger.code === 'T2'));

  const busy = base();
  const noT2 = new SparseVisionRouter().evaluate(busy, compileSnapshot(busy));
  assert.ok(!noT2.triggers.some((trigger) => trigger.code === 'T2'));

  const small = raw([el('only', 'button', '继续')], { viewport: { width: 400, height: 300 } });
  const noT2Small = new SparseVisionRouter().evaluate(small, compileSnapshot(small));
  assert.ok(!noT2Small.triggers.some((trigger) => trigger.code === 'T2'));
});

test('T3 requires two consecutive verification failures and resets after success', () => {
  const input = base();
  const snapshot = compileSnapshot(input);
  const router = new SparseVisionRouter();
  assert.equal(router.evaluate(input, snapshot).shouldInspect, false);
  router.recordVerificationFailure('b1');
  assert.equal(router.evaluate(input, snapshot).triggers.some((trigger) => trigger.code === 'T3'), false);
  router.recordVerificationFailure('b1');
  const route = router.evaluate(input, snapshot);
  assert.ok(route.triggers.some((trigger) => trigger.code === 'T3' && trigger.refs.includes('b1')));
  router.recordVerificationSuccess('b1');
  assert.equal(router.evaluate(input, snapshot).shouldInspect, false);
});

test('T4 is an explicit inspect_roi request and the fast path has no triggers', () => {
  const input = base();
  const snapshot = compileSnapshot(input);
  const router = new SparseVisionRouter();
  const fast = router.evaluate(input, snapshot);
  assert.equal(fast.shouldInspect, false);
  assert.match(fast.reason, /structured fast-path/);
  const explicit = router.evaluate(input, snapshot, { explicit: true, targetRef: 'b1' });
  assert.ok(explicit.shouldInspect);
  const t4 = explicit.triggers.find((trigger) => trigger.code === 'T4');
  assert.deepEqual(t4?.refs, ['b1']);
});
