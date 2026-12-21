import test from 'node:test';
import assert from 'node:assert/strict';
import { PIXEL_MSE_THRESHOLD, pixelMse, verifyAction } from '../dist/index.js';
import { VIEWPORT, box, el, pixels } from './helpers.mjs';

const P_OK = { ok: true, durationMs: 0 };
const P_FAIL = { ok: false, code: 'OCCLUDED', message: 'overlay', durationMs: 0 };

function obs(epoch, elements, extra = {}) {
  return { epoch, url: 'https://example.test/form', viewport: VIEWPORT, elements, ...extra };
}

const field = el('e1', 'input', '报销事由', { value: '', box: box(100, 100, 300, 32) });
const button = el('e2', 'button', '提交审批', { box: box(100, 160, 120, 36) });

test('L1 value read-back verifies writes and rejects value mismatch with self-heal hint', () => {
  const before = obs(1, [field, button]);
  const after = obs(2, [{ ...field, value: '客户拜访交通费' }, button]);
  const good = verifyAction({ op: 'fill', ref: 'e1', value: '客户拜访交通费' }, before, after, { preflight: P_OK });
  assert.equal(good.status, 'VERIFIED');
  assert.equal(good.code, 'VALUE_VERIFIED');
  assert.equal(good.layers.L1, 'PASS');
  assert.equal(good.layers.L0, 'PASS');

  const bad = verifyAction({ op: 'fill', ref: 'e1', value: '客户拜访交通费' }, before, obs(2, [field, button]), { preflight: P_OK });
  assert.equal(bad.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(bad.code, 'VALUE_MISMATCH');
  assert.match(bad.detail, /逐字符键入/);
  assert.deepEqual(bad.evidence.expectedValue, '客户拜访交通费');
  assert.equal(bad.evidence.value, '');
});

test('L0 rejection and missing target are surfaced as structured failures', () => {
  const before = obs(1, [field, button]);
  const blocked = verifyAction({ op: 'click', ref: 'e2' }, before, before, { preflight: P_FAIL });
  assert.equal(blocked.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(blocked.code, 'L0_BLOCKED');
  assert.equal(blocked.layers.L0, 'FAIL');

  const vanished = verifyAction({ op: 'click', ref: 'e2' }, before, obs(2, [field]), { preflight: P_OK });
  assert.equal(vanished.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(vanished.code, 'ELEMENT_DISAPPEARED');
});

test('checkbox action compares the read-back checked state', () => {
  const boxEl = el('e3', 'checkbox', '确认', { checked: false });
  const before = obs(1, [boxEl]);
  const yes = verifyAction({ op: 'check', ref: 'e3' }, before, obs(2, [{ ...boxEl, checked: true }]), { preflight: P_OK });
  assert.equal(yes.status, 'VERIFIED');
  assert.equal(yes.code, 'CHECKBOX_VERIFIED');
  const no = verifyAction({ op: 'check', ref: 'e3' }, before, before, { preflight: P_OK });
  assert.equal(no.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(no.code, 'CHECKBOX_MISMATCH');
});

test('click verification requires an observable effect: URL, DOM, network or pixel', () => {
  const before = obs(1, [button]);
  const noEffect = verifyAction({ op: 'click', ref: 'e2' }, before, obs(2, [button]), { preflight: P_OK });
  assert.equal(noEffect.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(noEffect.code, 'NO_EFFECT');

  const focusOnly = verifyAction({ op: 'click', ref: 'e2' }, before, obs(2, [{ ...button, focused: true }]), { preflight: P_OK });
  assert.equal(focusOnly.status, 'UNVERIFIED_NO_EFFECT', 'a focus-only difference must not prove a click took effect');

  const urlChanged = verifyAction({ op: 'click', ref: 'e2' }, before, obs(2, [button], { url: 'https://example.test/done' }), { preflight: P_OK });
  assert.equal(urlChanged.status, 'VERIFIED');
  assert.equal(urlChanged.code, 'EFFECT_VERIFIED');
  assert.equal(urlChanged.evidence.urlChanged, true);

  const domAdded = verifyAction({ op: 'click', ref: 'e2' }, before, obs(2, [button, el('toast', 'status', '保存成功')]), { preflight: P_OK });
  assert.equal(domAdded.status, 'VERIFIED');
  assert.equal(domAdded.code, 'EFFECT_VERIFIED');

  const networkOk = verifyAction(
    { op: 'click', ref: 'e2' },
    before,
    obs(2, [button], { network: [{ url: 'https://example.test/api', method: 'POST', status: 200, ok: true, body: { success: true } }] }),
    { preflight: P_OK },
  );
  assert.equal(networkOk.status, 'VERIFIED');
  assert.equal(networkOk.code, 'NETWORK_VERIFIED');
});

test('HTTP errors and business error JSON are never accepted as success', () => {
  const before = obs(1, [button]);
  const error = verifyAction(
    { op: 'click', ref: 'e2' },
    before,
    obs(2, [button], { network: [{ url: 'https://example.test/api', status: 500, ok: false }] }),
    { preflight: P_OK },
  );
  assert.equal(error.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(error.code, 'NETWORK_ERROR');
  assert.equal(error.layers.L1, 'FAIL');

  const business = verifyAction(
    { op: 'click', ref: 'e2' },
    before,
    obs(2, [button], { network: [{ url: 'https://example.test/api', status: 200, ok: true, body: { success: false, error: 'silent validation' } }] }),
    { preflight: P_OK },
  );
  assert.equal(business.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(business.code, 'NETWORK_ERROR');
});

test('L2 pixel diff catches Canvas writes and does not trust sub-threshold noise', () => {
  const canvas = el('e3', 'canvas', '签名板', { box: box(100, 100, 300, 200) });
  const beforeFrame = pixels(100);
  const changedFrame = pixels(100);
  changedFrame.gray[0] = 240;
  changedFrame.gray[1] = 20;
  assert.ok(pixelMse(beforeFrame, changedFrame) > PIXEL_MSE_THRESHOLD);

  const before = obs(1, [canvas], { pixels: { e3: beforeFrame } });
  const after = obs(2, [canvas], { pixels: { e3: changedFrame } });
  const changed = verifyAction({ op: 'click', ref: 'e3' }, before, after, { preflight: P_OK });
  assert.equal(changed.status, 'VERIFIED');
  assert.equal(changed.code, 'PIXEL_VERIFIED');
  assert.equal(changed.layers.L2, 'PASS');
  assert.ok(changed.evidence.pixelMse > PIXEL_MSE_THRESHOLD);

  const noise = pixels(100);
  noise.gray[0] = 101;
  const noisy = verifyAction({ op: 'click', ref: 'e3' }, before, obs(2, [canvas], { pixels: { e3: noise } }), { preflight: P_OK });
  assert.equal(noisy.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(noisy.code, 'PIXEL_UNCHANGED');
  assert.equal(noisy.layers.L2, 'FAIL');
});
