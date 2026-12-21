import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXT_WINDOW_TOKENS,
  ContextLedger,
  diffSnapshots,
  estimateTokens,
} from '../dist/index.js';
import { box, el, raw, snap } from './helpers.mjs';

function valueSnapshot(epoch, value) {
  return snap(
    raw(
      [
        el('e1', 'input', '报销事由', { value, required: true, box: box(100, 100, 300, 32) }),
        el('e2', 'button', '提交审批', { box: box(100, 160, 120, 36) }),
      ],
      { epoch },
    ),
  );
}

test('state diff tracks added/removed/modified elements by ref', () => {
  const before = valueSnapshot(1, 'old');
  const after = valueSnapshot(2, 'new');
  const diff = diffSnapshots(before, after);
  assert.equal(diff.modified.length, 1);
  assert.equal(diff.modified[0].ref, 'e1');
  assert.deepEqual(diff.modified[0].fields, ['value']);
  assert.ok(diff.rendered.includes('value "old" → "new"'));
  assert.ok(diff.rendered.includes('Δ epoch 1→2'));
  assert.ok(diff.tokens > 0);

  const addedRaw = raw(
    [...before.elements.map((e) => ({ ...e })), el('e3', 'status', '已经提交', { badge: '完成' })],
    { epoch: 2 },
  );
  const withBadge = snap(addedRaw);
  const addedDiff = diffSnapshots(before, withBadge);
  assert.equal(addedDiff.added.length, 1);
  assert.equal(addedDiff.added[0].ref, 'e3');

  const shrunk = snap(raw([{ ...before.elements[1], region: 'main' }], { epoch: 3 }));
  const removedDiff = diffSnapshots(before, shrunk);
  assert.ok(removedDiff.removed.some((node) => node.ref === 'e1'));
});

test('context ledger keeps latest snapshot + two diffs and folds older steps into <=40-token summaries', () => {
  const ledger = new ContextLedger(CONTEXT_WINDOW_TOKENS);
  assert.equal(ledger.ingest(valueSnapshot(1, 'v0')), null);
  for (let i = 1; i <= 19; i += 1) {
    ledger.ingest(valueSnapshot(i + 1, `v${i}`), {
      action: 'batch_fill([e1])',
      outcome: 'VERIFIED',
    });
  }
  const view = ledger.view();
  assert.equal(view.recentDiffs.length, 2);
  assert.equal(view.foldedSummaries.length, 17);
  assert.ok(view.foldedSummaries.every((summary) => estimateTokens(summary.text) <= 40));
  assert.ok(view.foldedSummaries.every((summary) => summary.tokens <= 40));
  assert.ok(view.foldedSummaries[0].text.startsWith('Step 1: batch_fill([e1])'));
  assert.ok(view.foldedSummaries[0].text.includes('VERIFIED'));
  assert.ok(view.estimatedTokens <= CONTEXT_WINDOW_TOKENS);
  assert.ok(view.estimatedTokens < 5000, 'short fixture stays far below the 24K ceiling');
  assert.equal(ledger.latestEpoch, 20);
  assert.ok(view.rendered.includes('v19'));
  assert.ok(view.rendered.includes('recent state diffs'));
  assert.ok(view.rendered.includes('folded action history'));
  assert.equal(ledger.summary().recentDiffCount, 2);
  assert.equal(ledger.summary().foldedCount, 17);
});

test('a tighter context budget evicts oldest folded summaries first', () => {
  const ledger = new ContextLedger(200);
  ledger.ingest(valueSnapshot(1, 'v0'));
  for (let i = 1; i <= 15; i += 1) {
    ledger.ingest(valueSnapshot(i + 1, `v${i}`), { action: 'fill', outcome: 'VERIFIED' });
  }
  const view = ledger.view();
  assert.ok(view.foldedSummaries.length < 13);
  assert.ok(view.estimatedTokens <= 200);
  assert.equal(ledger.latestEpoch, 16);
  assert.ok(view.rendered.includes('v15'));
});
