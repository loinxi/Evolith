import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXT_WINDOW_TOKENS,
  HybridActEngine,
  MemoryAdapter,
  createDemoAdapter,
  createDemoEngine,
} from '../dist/index.js';
import { VIEWPORT, box, el, raw } from './helpers.mjs';

test('demo flow: compact observe → preflight-guarded batch → cross-layer verification', async () => {
  const engine = createDemoEngine();
  const first = await engine.observe();
  assert.equal(first.status, 'OBSERVED');
  assert.equal(first.snapshot.view, 'compact');
  assert.equal(first.snapshot.view, 'compact');
  assert.equal(first.snapshot.stats.interactiveCount, 6);
  assert.ok(first.snapshot.stats.estimatedTokens < 24000);
  assert.equal(first.visionRoute.shouldInspect, false);
  assert.ok(first.context.estimatedTokens < 5000);

  const result = await engine.actBatch(
    [
      { op: 'fill', ref: 'e2', value: '客户拜访交通费' },
      { op: 'fill', ref: 'e3', value: '128.50' },
      { op: 'check', ref: 'e4' },
      { op: 'click', ref: 'e5' },
    ],
    { expectedEpoch: first.snapshot.epoch },
  );
  assert.equal(result.status, 'VERIFIED');
  assert.equal(result.completed, 4);
  assert.equal(result.total, 4);
  assert.deepEqual(
    result.receipts.map((receipt) => receipt.code),
    ['VALUE_VERIFIED', 'VALUE_VERIFIED', 'CHECKBOX_VERIFIED', 'NETWORK_VERIFIED'],
  );
  assert.ok(result.receipts.every((receipt) => receipt.status === 'VERIFIED'));
  assert.ok(result.snapshot.rendered.includes('val="客户拜访交通费"'));
  assert.ok(result.snapshot.rendered.includes('val="128.50"'));
  assert.ok(result.snapshot.rendered.includes('state=checked'));
  assert.ok(result.snapshot.rendered.includes('已提交'));
  assert.ok(result.context.estimatedTokens < CONTEXT_WINDOW_TOKENS);
  assert.ok(result.context.recentDiffCount <= 2);
  assert.equal(engine.ledger.view().recentDiffs.length, 2);
});

test('expected_epoch rejects stale refs before any action is executed', async () => {
  const engine = createDemoEngine();
  const first = await engine.observe();
  const fill = await engine.actBatch([{ op: 'fill', ref: 'e2', value: '已改' }], { expectedEpoch: first.snapshot.epoch });
  assert.equal(fill.status, 'VERIFIED');
  const stale = await engine.actBatch([{ op: 'click', ref: 'e5' }], { expectedEpoch: first.snapshot.epoch });
  assert.equal(stale.status, 'PRECHECK_FAILED');
  assert.equal(stale.code, 'STALE_REF');
  assert.equal(stale.completed, 0);
});

test('a click that produces no DOM/URL/network/pixel effect is UNVERIFIED_NO_EFFECT; two failures emit T3', async () => {
  const engine = createDemoEngine();
  const first = await engine.actBatch([{ op: 'click', ref: 'e7' }]);
  assert.equal(first.status, 'UNVERIFIED_NO_EFFECT');
  assert.equal(first.code, 'NO_EFFECT');
  assert.equal(first.failedStep, 0);
  assert.equal(first.receipts.length, 1);
  assert.equal(first.visionRoute.triggers.some((trigger) => trigger.code === 'T3'), false);

  const second = await engine.actBatch([{ op: 'click', ref: 'e7' }]);
  assert.equal(second.status, 'UNVERIFIED_NO_EFFECT');
  assert.ok(second.visionRoute.triggers.some((trigger) => trigger.code === 'T3' && trigger.refs.includes('e7')));
});

test('high-risk action freezes the queue, locks other tools, and continues after human Resume', async () => {
  const adapter = createDemoAdapter();
  const engine = new HybridActEngine({ adapter });
  await engine.observe();
  const waiting = await engine.actBatch([{ op: 'click', ref: 'e8' }]);
  assert.equal(waiting.status, 'WAITING_FOR_HUMAN');
  assert.equal(waiting.block.code, 'HIGH_RISK_ACTION');
  assert.deepEqual(waiting.allowedTools, ['resume_hitl']);
  assert.equal(adapter.getElement('e6').name, '未提交', 'gate blocked before the write');
  assert.equal(waiting.receipts.length, 0);

  const blockedObserve = await engine.observe();
  assert.equal(blockedObserve.status, 'WAITING_FOR_HUMAN');
  const blockedAgain = await engine.actBatch([{ op: 'click', ref: 'e5' }]);
  assert.equal(blockedAgain.status, 'WAITING_FOR_HUMAN');
  assert.equal(adapter.getElement('e6').name, '未提交');

  const resumed = await engine.resumeHitl('resume');
  assert.equal(resumed.status, 'VERIFIED');
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.receipts[0].code, 'NETWORK_VERIFIED');
  assert.equal(adapter.getElement('e6').name, '审批通知已发送');
});

test('human Abort drops the frozen queue without executing it', async () => {
  const adapter = createDemoAdapter();
  const engine = new HybridActEngine({ adapter });
  await engine.observe();
  const waiting = await engine.actBatch([{ op: 'click', ref: 'e8' }]);
  assert.equal(waiting.status, 'WAITING_FOR_HUMAN');
  const aborted = await engine.resumeHitl('abort');
  assert.equal(aborted.status, 'ABORTED');
  assert.equal(adapter.getElement('e6').name, '未提交');
  assert.equal(engine.isWaitingForHuman(), false);
});

test('CAPTCHA gate does not resume until the blocker is actually cleared, then continues the frozen batch', async () => {
  const adapter = createDemoAdapter();
  adapter.addElement(el('cap', 'image', '滑块验证码', { region: 'header', box: box(900, 80, 200, 80) }));
  const engine = new HybridActEngine({ adapter });
  await engine.observe();
  const waiting = await engine.actBatch([{ op: 'fill', ref: 'e2', value: '客户拜访交通费' }]);
  assert.equal(waiting.status, 'WAITING_FOR_HUMAN');
  assert.equal(waiting.block.code, 'CAPTCHA');

  const still = await engine.resumeHitl('resume');
  assert.equal(still.status, 'STILL_WAITING_FOR_HUMAN');
  assert.equal(still.block.id, waiting.block.id);
  assert.equal(adapter.getElement('e2').value, '', 'no action executes while the CAPTCHA is present');

  adapter.removeElement('cap');
  const resumed = await engine.resumeHitl('resume');
  assert.equal(resumed.status, 'VERIFIED');
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.completed, 1);
  assert.equal(adapter.getElement('e2').value, '客户拜访交通费');
});

test('abort_on_mutation stops before the next step when an intermediate click opens a dialog', async () => {
  let secondClicked = false;
  const initial = raw([
    el('b1', 'button', '下一步', { box: box(10, 10, 80, 30) }),
    el('b2', 'button', '提交', { box: box(100, 10, 80, 30) }),
  ]);
  const adapter = new MemoryAdapter(initial, {
    onPerform(step, ctx) {
      if (step.op === 'click' && step.ref === 'b1') {
        ctx.addElement(el('m1', 'dialog', '动态菜单', { region: 'overlay' }));
      }
      if (step.op === 'click' && step.ref === 'b2') secondClicked = true;
    },
  });
  const engine = new HybridActEngine({ adapter });
  await engine.observe();
  const result = await engine.actBatch([
    { op: 'click', ref: 'b1' },
    { op: 'click', ref: 'b2' },
  ]);
  assert.equal(result.status, 'ABORTED_ON_MUTATION');
  assert.equal(result.completed, 1);
  assert.equal(result.total, 2);
  assert.match(result.interruption ?? '', /dialog/);
  assert.equal(secondClicked, false);
  assert.equal(result.receipts.length, 1);
});

test('a skipped preflight in the middle of a batch reports PRECHECK_FAILED and the current snapshot', async () => {
  const initial = raw([
    el('b1', 'button', '下一步', { box: box(10, 10, 80, 30) }),
    el('b2', 'button', '继续', { box: box(100, 10, 80, 30) }),
  ]);
  const adapter = new MemoryAdapter(initial, {
    onPerform(step, ctx) {
      if (step.op === 'click' && step.ref === 'b1') ctx.updateElement('b2', { enabled: false });
    },
  });
  const engine = new HybridActEngine({ adapter });
  await engine.observe();
  const result = await engine.actBatch([
    { op: 'click', ref: 'b1' },
    { op: 'click', ref: 'b2' },
  ]);
  assert.equal(result.status, 'PRECHECK_FAILED');
  assert.equal(result.completed, 1);
  assert.equal(result.failedStep, 1);
  assert.equal(result.code, 'DISABLED');
  assert.ok(result.snapshot.rendered.includes('state=disabled'));
});

test('request_human_takeover and inspect_roi are real tools with explicit T4 routing', async () => {
  const engine = createDemoEngine();
  const requested = await engine.requestHumanTakeover('请人判断图表语义');
  assert.equal(requested.status, 'WAITING_FOR_HUMAN');
  assert.equal(requested.block.code, 'MODEL_REQUEST');
  assert.equal((await engine.observe()).status, 'WAITING_FOR_HUMAN');
  const resumed = await engine.resumeHitl('resume');
  assert.equal(resumed.status, 'RESUMED');
  assert.equal(resumed.resumed, true);

  const roi = await engine.inspectRoi({
    region_rect: { x: 200, y: 200, width: 640, height: 360 },
    query: '哪一天订单最高？',
  });
  assert.equal(roi.status, 'VISION_RESULT');
  assert.ok(roi.roi.longEdge >= 448 && roi.roi.longEdge <= 768);
  assert.ok(roi.route.triggers.some((trigger) => trigger.code === 'T4'));
  assert.ok(roi.points.length > 0);
  assert.ok(roi.points[0].screen.x >= roi.roi.x && roi.points[0].screen.x <= roi.roi.x + roi.roi.width);

  const noVision = new HybridActEngine({ adapter: createDemoAdapter() });
  const noVisionRoi = await noVision.inspectRoi({ region_rect: { x: 0, y: 0, width: 600, height: 300 }, query: 'x' });
  assert.equal(noVisionRoi.status, 'VISION_NOT_CONFIGURED');
  assert.ok(noVisionRoi.roi.longEdge <= 768);
});
