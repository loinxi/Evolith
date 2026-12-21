import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileSnapshot,
  detectInterruption,
  preflightStep,
} from '../dist/index.js';
import { VIEWPORT, box, el, raw } from './helpers.mjs';

const base = raw([
  el('b1', 'button', '下一步', { box: box(100, 100, 90, 32) }),
  el('i1', 'input', '金额', { value: '', box: box(100, 150, 200, 32) }),
  el('disabled', 'button', '不可用', { enabled: false, box: box(10, 10, 50, 30) }),
  el('readonly', 'input', '只读字段', { readonly: true, box: box(100, 200, 200, 32) }),
  el('covered', 'button', '被遮挡', { occludedBy: 'overlay', box: box(300, 100, 100, 30) }),
  el('offscreen', 'button', '屏幕外', { box: box(1400, 900, 100, 30) }),
  el('title', 'heading', '标题', { box: box(20, 20, 200, 40) }),
]);

test('pre-flight validates alive/enabled/readonly/occlusion/viewport/role in one synchronous pass', () => {
  assert.equal(preflightStep({ op: 'click', ref: 'b1' }, base).ok, true);
  assert.equal(preflightStep({ op: 'fill', ref: 'i1', value: '128.50' }, base).ok, true);

  assert.equal(preflightStep({ op: 'click', ref: 'missing' }, base).code, 'STALE_REF');
  assert.equal(preflightStep({ op: 'click', ref: 'disabled' }, base).code, 'DISABLED');
  assert.equal(preflightStep({ op: 'fill', ref: 'readonly', value: 'x' }, base).code, 'READONLY');
  assert.equal(preflightStep({ op: 'click', ref: 'covered' }, base).code, 'OCCLUDED');
  assert.equal(preflightStep({ op: 'click', ref: 'offscreen' }, base).code, 'OUT_OF_VIEWPORT');
  assert.equal(preflightStep({ op: 'click', ref: 'title' }, base).code, 'NOT_ACTIONABLE');
  assert.equal(preflightStep({ op: 'fill', ref: 'i1' }, base).code, 'INVALID_STEP');
  assert.equal(preflightStep({ op: 'click', ref: 'b1' }, base, { expectedEpoch: 999 }).code, 'STALE_REF');

  const valid = preflightStep({ op: 'click', ref: 'b1' }, base);
  assert.ok(valid.durationMs >= 0 && valid.durationMs < 50);
});

test('mid-batch interruption detector only stops for new blocker surfaces', () => {
  const beforeInput = raw([el('b1', 'button', '下一步'), el('b2', 'button', '提交')]);
  const afterDialog = raw(
    [el('b1', 'button', '下一步'), el('b2', 'button', '提交'), el('d1', 'dialog', '保存成功')],
    { epoch: 2 },
  );
  const afterNormalField = raw(
    [el('b1', 'button', '下一步'), el('b2', 'button', '提交'), el('s1', 'status', '字段已更新')],
    { epoch: 2 },
  );
  const before = compileSnapshot(beforeInput);
  assert.match(detectInterruption(before, compileSnapshot(afterDialog)) ?? '', /dialog/);
  assert.equal(detectInterruption(before, compileSnapshot(afterNormalField)), null);
});
