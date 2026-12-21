import test from 'node:test';
import assert from 'node:assert/strict';
import { AxionEngine, AxionSdkClient, HybridActEngine, HybridActSdkClient, connectLocalSdk } from '../dist/index.js';

test('stdio MCP server exposes the proposal tools and runs the full guarded flow', async (t) => {
  const client = await connectLocalSdk({ cwd: process.cwd() });
  t.after(async () => {
    await client.close();
  });

  assert.equal(HybridActEngine, AxionEngine);
  assert.equal(HybridActSdkClient, AxionSdkClient);
  assert.ok(client instanceof AxionSdkClient);
  const tools = await client.listTools();
  assert.deepEqual([...tools].sort(), [
    'act_batch',
    'inspect_roi',
    'observe',
    'request_human_takeover',
    'resume_hitl',
  ]);

  const first = await client.observe();
  assert.equal(first.status, 'OBSERVED');
  assert.equal(first.snapshot.view, 'compact');
  assert.match(first.snapshot.rendered, /^# Evolith /);

  const result = await client.actBatch(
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

  const fake = await client.actBatch([{ op: 'click', ref: 'e7' }]);
  assert.equal(fake.status, 'UNVERIFIED_NO_EFFECT');

  const gate = await client.actBatch([{ op: 'click', ref: 'e8' }]);
  assert.equal(gate.status, 'WAITING_FOR_HUMAN');
  assert.deepEqual(gate.allowedTools, ['resume_hitl']);
  const locked = await client.observe();
  assert.equal(locked.status, 'WAITING_FOR_HUMAN');

  const resumed = await client.resumeHitl('resume');
  assert.equal(resumed.status, 'VERIFIED');
  assert.equal(resumed.resumed, true);

  const roi = await client.inspectRoi({
    region_rect: { x: 100, y: 100, width: 600, height: 320 },
    query: '找最高柱',
  });
  assert.equal(roi.status, 'VISION_RESULT');
  assert.ok(roi.roi.longEdge >= 448 && roi.roi.longEdge <= 768);

  const takeover = await client.requestHumanTakeover('请确认是否继续');
  assert.equal(takeover.status, 'WAITING_FOR_HUMAN');
  assert.equal(takeover.block.code, 'MODEL_REQUEST');
  const closed = await client.resumeHitl('resume');
  assert.equal(closed.status, 'RESUMED');
});
