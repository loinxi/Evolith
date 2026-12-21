import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileSnapshot,
  estimateTokens,
  shouldKeepElement,
  truncateToTokenBudget,
} from '../dist/index.js';
import { box, el, raw, VIEWPORT } from './helpers.mjs';

test('snapshot compiler prunes layout, hidden nodes and prose while keeping controls, badges and visuals', () => {
  const input = raw([
    el('layout', 'generic', '布局容器'),
    el('hidden', 'button', '隐藏按钮', { hidden: true }),
    el('paragraph', 'paragraph', '一段很长的静态说明文字。'.repeat(20)),
    el('heading', 'heading', '差旅报销'),
    el('email', 'input', '收件人邮箱', { value: '', required: true, box: box(420, 180, 260, 32) }),
    el('password', 'input', '密码', { inputType: 'password', value: 'super-secret-password' }),
    el('submit', 'button', '提交审批', { box: box(420, 300, 120, 40) }),
    el('badge', 'status', '已保存', { badge: '草稿' }),
    el('canvas', 'canvas', '座位图', { box: box(600, 200, 400, 300), region: 'canvas' }),
    el('icon', 'button', undefined, { iconOnly: true, box: box(10, 10, 28, 28) }),
    el('kept-note', 'text', 'Important notice', { keep: true }),
  ]);

  assert.equal(shouldKeepElement(input.elements[0]), false);
  assert.equal(shouldKeepElement(input.elements[3]), true);

  const snapshot = compileSnapshot(input);
  const refs = snapshot.elements.map((node) => node.ref);
  assert.equal(snapshot.view, 'compact');
  assert.ok(!refs.includes('layout'));
  assert.ok(!refs.includes('hidden'));
  assert.ok(!refs.includes('paragraph'));
  for (const ref of ['heading', 'email', 'password', 'submit', 'badge', 'canvas', 'icon', 'kept-note']) {
    assert.ok(refs.includes(ref), `expected ${ref} to survive pruning`);
  }

  assert.match(snapshot.rendered, /\[email\] input "收件人邮箱" val="" \[box=420,180,260,32\] state=required/);
  assert.match(snapshot.rendered, /\[submit\] button "提交审批"/);
  assert.match(snapshot.rendered, /\[badge\] status "已保存" badge="草稿"/);
  assert.match(snapshot.rendered, /\[canvas\] canvas "座位图".*\[box=600,200,400,300\]/);
  assert.equal(snapshot.elements.find((node) => node.ref === 'canvas').visual, 'canvas');
  assert.match(snapshot.rendered, /icon-only/);
  assert.ok(snapshot.rendered.includes('Important notice'));
  assert.ok(!snapshot.rendered.includes('super-secret-password'), 'password values must never leak into the snapshot');
  assert.ok(snapshot.rendered.includes('••••••'));
  assert.ok(snapshot.stats.estimatedTokens <= snapshot.stats.budgetTokens);
  assert.equal(snapshot.stats.keptElements, snapshot.elements.length);
  assert.equal(snapshot.stats.interactiveCount, 4);
});

test('large snapshots use Skeleton and region drill-down', () => {
  const elements = Array.from({ length: 12 }, (_, index) =>
    el(
      `f${index}`,
      'input',
      `第 ${index + 1} 项很长的业务字段名称用于检验骨架压缩`,
      {
        value: '',
        required: true,
        region: index < 6 ? 'form' : 'advanced',
        box: box(100 + index * 10, 100 + index * 30, 240, 30),
      },
    ),
  );
  const input = raw(elements);
  const compact = compileSnapshot(input);
  assert.equal(compact.view, 'compact');

  const skeleton = compileSnapshot(input, { maxTokens: 120 });
  assert.equal(skeleton.view, 'skeleton');
  assert.equal(skeleton.elements.length, 0);
  assert.ok(skeleton.skeleton && skeleton.skeleton.length === 2);
  assert.ok(skeleton.rendered.includes('view=skeleton'));
  assert.ok(skeleton.rendered.includes('hint=call observe(region='));
  assert.ok(skeleton.skeleton.some((region) => region.region === 'form'));
  assert.ok(skeleton.stats.estimatedTokens < compact.stats.estimatedTokens);

  const drill = compileSnapshot(input, { region: 'advanced' });
  assert.equal(drill.view, 'drilldown');
  assert.equal(drill.region, 'advanced');
  assert.ok(drill.elements.length === 6);
  assert.ok(drill.elements.every((node) => node.region === 'advanced'));
  assert.ok(drill.rendered.includes('region=advanced'));
  assert.ok(!drill.rendered.includes('[f0]'));
  assert.ok(drill.rendered.includes('[f11]'));
});

test('token helpers use a deterministic CJK-aware heuristic and enforce summary budget', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('中文'), 2);
  assert.ok(estimateTokens('hello world') > 0);
  const rawLong = `Step 7: batch_fill([e4,e5,e6,e7,e8,e9]) → VERIFIED (${'长'.repeat(500)})`;
  const trimmed = truncateToTokenBudget(rawLong, 40);
  assert.ok(estimateTokens(trimmed) <= 40);
  assert.ok(trimmed.endsWith('…'));
  assert.ok(truncateToTokenBudget('short', 40) === 'short');
  assert.equal(truncateToTokenBudget('anything', 0), '');
});
