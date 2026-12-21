import test from 'node:test';
import assert from 'node:assert/strict';
import { HitlGate, detectHitlCandidates } from '../dist/index.js';
import { VIEWPORT, el, raw } from './helpers.mjs';

test('deterministic feature probes cover CAPTCHA, password, high-risk action and sensitive path', () => {
  const captcha = raw([el('cap', 'image', '滑块验证码'), el('b', 'button', '继续')]);
  assert.equal(detectHitlCandidates(captcha, [{ op: 'click', ref: 'b' }])[0].code, 'CAPTCHA');

  const password = raw([el('pwd', 'input', '密码', { inputType: 'password' }), el('b', 'button', '继续')]);
  assert.equal(detectHitlCandidates(password, [{ op: 'click', ref: 'b' }])[0].code, 'PASSWORD');

  const risky = raw([el('pay', 'button', '确认付款'), el('b', 'button', '继续')]);
  assert.equal(detectHitlCandidates(risky, [{ op: 'click', ref: 'pay' }])[0].code, 'HIGH_RISK_ACTION');

  const path = raw([el('file', 'input', '归档路径', { value: '' })]);
  const pathSteps = [{ op: 'fill', ref: 'file', value: 'C:\\Windows\\System32\\drivers\\etc\\hosts' }];
  assert.equal(detectHitlCandidates(path, pathSteps)[0].code, 'SENSITIVE_PATH');

  const routine = raw([el('b', 'button', '继续'), el('i', 'input', '姓名')]);
  assert.deepEqual(detectHitlCandidates(routine, [{ op: 'click', ref: 'b' }]), []);
});

test('hard gate stores a single active block and requires captcha clearance before resume', () => {
  const withCaptcha = raw([el('cap', 'image', '滑块验证码'), el('b', 'button', '继续')]);
  const cleared = raw([el('b', 'button', '继续')], { epoch: 2 });
  const gate = new HitlGate();
  const block = gate.assess(withCaptcha, [{ op: 'click', ref: 'b' }]);
  assert.equal(block.code, 'CAPTCHA');
  assert.equal(block.id, 'hitl-1');
  assert.equal(gate.isWaiting(), true);

  // Calling assess again cannot create a new block or bypass the active one.
  assert.equal(gate.assess(cleared, [{ op: 'click', ref: 'b' }]).id, block.id);
  assert.match(gate.stillBlocking(block, withCaptcha) ?? '', /still present/);
  assert.equal(gate.stillBlocking(block, cleared), null);
  gate.clear(block.id);
  assert.equal(gate.isWaiting(), false);
  assert.equal(gate.assess(cleared, [{ op: 'click', ref: 'b' }]), null);
});

test('human approval can authorize a high-risk block, and model request uses the same gate', () => {
  const risky = raw([el('pay', 'button', '确认付款')]);
  const gate = new HitlGate();
  const block = gate.assess(risky, [{ op: 'click', ref: 'pay' }]);
  assert.equal(block.code, 'HIGH_RISK_ACTION');
  const afterApproval = gate.assess(risky, [{ op: 'click', ref: 'pay' }], { ignoreBlock: block });
  assert.equal(afterApproval.id, block.id, 'active block must remain until explicitly cleared');

  gate.clear(block.id);
  assert.equal(gate.assess(risky, [{ op: 'click', ref: 'pay' }], { ignoreBlock: block }), null);

  const request = gate.requestFromModel('需要人判断界面状态', 4);
  assert.equal(request.code, 'MODEL_REQUEST');
  assert.equal(request.snapshotEpoch, 4);
  assert.equal(gate.isWaiting(), true);
  gate.clear();
  assert.equal(gate.isWaiting(), false);
});
