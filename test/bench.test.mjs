import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  loadHybridBenchManifest,
  runCatalogCheck,
  validateHybridBenchManifest,
} from '../dist/index.js';

test('HybridBench-25 frozen catalogue has 25 tasks, 5×5 categories and the 18+7 source split', () => {
  const manifest = loadHybridBenchManifest();
  assert.equal(manifest.tasks.length, 25);
  assert.equal(manifest.categories.length, 5);
  const checks = validateHybridBenchManifest(manifest);
  assert.equal(checks.length, 13);
  assert.ok(checks.every((check) => check.ok), JSON.stringify(checks.filter((check) => !check.ok)));
  assert.equal(manifest.tasks.filter((task) => task.source === 'sandbox').length, 18);
  assert.equal(manifest.tasks.filter((task) => task.source === 'public-native').length, 7);
  assert.equal(manifest.metrics.length, 6);
  assert.equal(manifest.ablations.length, 5);
  assert.equal(manifest.externalBaselines.length, 3);
  assert.equal(new Set(manifest.tasks.map((task) => task.id)).size, 25);
  assert.ok(manifest.tasks.every((task) => task.evaluator === manifest.categories.find((category) => category.id === task.category).evaluator));
});

test('catalogue check is honest: no measured agent score is fabricated', () => {
  const report = runCatalogCheck();
  assert.equal(report.passed, true);
  assert.equal(report.stage, 'catalog-check-only');
  assert.equal(report.measuredScores, null);
  assert.match(report.note, /no agent\/model scored run/i);
  assert.deepEqual(report.counts, {
    tasks: 25,
    categories: 5,
    sandbox: 18,
    publicNative: 7,
    metrics: 6,
    ablations: 5,
    externalBaselines: 3,
  });
});

test('catalogue validation catches a broken task distribution', () => {
  const manifest = structuredClone(loadHybridBenchManifest());
  manifest.tasks.pop();
  const checks = validateHybridBenchManifest(manifest);
  assert.equal(checks.find((check) => check.id === 'task-count').ok, false);
  assert.equal(checks.find((check) => check.id === 'category-membership').ok, false);
  assert.equal(checks.find((check) => check.id === 'source-split').ok, false);
});

test('CLI doctor and bench return machine-readable, successful reports', () => {
  const doctorText = execFileSync(process.execPath, ['dist/cli.js', 'doctor', '--json'], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
  const doctor = JSON.parse(doctorText);
  assert.equal(doctor.ok, true);
  assert.equal(doctor.config.contextWindowTokens, 24000);
  assert.ok(doctor.tools.includes('observe'));
  assert.ok(doctor.checks.some((check) => check.id === 'restricted-cdp-driver' && check.ok === false));

  const benchText = execFileSync(process.execPath, ['dist/cli.js', 'bench', '--json'], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
  const bench = JSON.parse(benchText);
  assert.equal(bench.passed, true);
  assert.equal(bench.measuredScores, null);
  assert.equal(bench.counts.tasks, 25);
});
