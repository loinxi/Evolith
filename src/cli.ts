#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AxionEngine } from './core/engine.js';
import { BrowserAdapter } from './adapters/browser.js';
import { parseArgs } from 'node:util';
import { createDemoEngine } from './adapters/demo.js';
import { runCatalogCheck } from './bench/benchmark.js';
import {
  CONTEXT_WINDOW_TOKENS,
  DEFAULT_SNAPSHOT_BUDGET,
  ROI_MAX_LONG_EDGE,
  ROI_MIN_LONG_EDGE,
  T2_MAX_INTERACTIVE,
  T3_CONSECUTIVE_FAILURES,
  TOOL_NAMES,
} from './constants.js';
import { runStdioMcpServer, SERVER_VERSION } from './mcp/server.js';
import type { BatchResult } from './types.js';

const USAGE = `Evolith ${SERVER_VERSION}

Usage:
  axion mcp                 Start the stdio MCP server (official SDK transport)
  axion mcp --browser URL [--cdp http://127.0.0.1:9222 | --executable PATH] [--headed]
                            Open isolated Chrome or attach to one exact local CDP tab
  axion demo                Run an in-memory verification / HITL walkthrough
  axion doctor [--json]     Machine-readable runtime and boundary self-check
  axion bench [--reproduce] Run the HybridBench-25 catalogue self-check
  axion --version           Print package version

Without --browser the server uses the simulated adapter. Browser mode allows only
the starting origin. Complete gated actions manually, then resume and observe again.
`;

function printResultLine(label: string, result: BatchResult): void {
  const extras: string[] = [];
  if (result.receipts.length) {
    extras.push(result.receipts.map((receipt) => `${receipt.code}:${receipt.status}`).join(' → '));
  }
  if (result.message) extras.push(result.message);
  if (result.diagnostic) extras.push(result.diagnostic);
  console.log(`  ${label}: ${result.status}${result.completed ? ` (${result.completed}/${result.total})` : ''}${extras.length ? ` — ${extras.join(' | ')}` : ''}`);
}

async function runDemo(): Promise<void> {
  const engine = createDemoEngine();
  console.log('Evolith demo — simulated expense approval flow\n');
  const first = await engine.observe();
  if (!first.snapshot) throw new Error('demo observe returned no snapshot');
  console.log(first.snapshot.rendered);
  console.log(
    `\ncontext=${first.context?.estimatedTokens}/${first.context?.budgetTokens} estimated tok; route=${first.visionRoute?.reason}\n`,
  );

  console.log('1) Speculative batch: fill two fields, confirm, submit (4 steps, local preflight each)');
  const submit = await engine.actBatch(
    [
      { op: 'fill', ref: 'e2', value: '客户拜访交通费' },
      { op: 'fill', ref: 'e3', value: '128.50' },
      { op: 'check', ref: 'e4' },
      { op: 'click', ref: 'e5' },
    ],
    { expectedEpoch: first.snapshot.epoch },
  );
  printResultLine('submit batch', submit);
  console.log('  receipts:', submit.receipts.map((receipt) => `${receipt.code} [${receipt.status}]`).join(', '));

  console.log('\n2) Fake-success trap: click "保存草稿" which returns nothing and changes nothing');
  printResultLine('save draft', await engine.actBatch([{ op: 'click', ref: 'e7' }]));

  console.log('\n3) High-risk gate: "发送邮件通知" is stopped before execution');
  const waiting = await engine.actBatch([{ op: 'click', ref: 'e8' }]);
  printResultLine('email', waiting);
  if (waiting.block) {
    console.log(`  WAITING_FOR_HUMAN ${waiting.block.id} · ${waiting.block.code} · ${waiting.block.reason}`);
    console.log(`  suggested human action: ${waiting.block.suggestedHumanAction}`);
  }
  console.log('\n4) Human resumes; frozen queue continues only after re-observation');
  printResultLine('resume', await engine.resumeHitl('resume'));

  console.log('\n5) T4 explicit ROI inspection (demo fixture VisionAdapter)');
  const roi = await engine.inspectRoi({
    region_rect: { x: 200, y: 200, width: 640, height: 360 },
    query: '找出订单量最高的一天和数值',
  });
  console.log(
    `  ${roi.status}: roi=${roi.roi?.width}x${roi.roi?.height}px longEdge=${roi.roi?.longEdge} estimatedImageTokens=${roi.imageTokensEstimate} answer=${roi.answer ?? ''}`,
  );

  console.log('\nContext ledger summary:', JSON.stringify(engine.ledger.summary()));
  console.log(
    `Recent diffs=${engine.ledger.view().recentDiffs.length}; folded summaries=${engine.ledger.view().foldedSummaries.length}`,
  );
  console.log('\nAll demo operations were against MemoryAdapter; no real browser, desktop or account was touched.');
}

function parseNodeMajor(version: string): number {
  const major = Number.parseInt(version.replace(/^v/, '').split('.')[0] ?? '0', 10);
  return Number.isFinite(major) ? major : 0;
}

async function runDoctor(json: boolean): Promise<number> {
  const engine = createDemoEngine();
  const adapterHealth = await engine.adapter.health?.();
  const catalog = runCatalogCheck();
  const nodeOk = parseNodeMajor(process.versions.node) >= 22;
  const checks = [
    {
      id: 'node-runtime',
      critical: true,
      ok: nodeOk,
      detail: `node ${process.versions.node} (need >=22.12 for this package)`,
    },
    {
      id: 'snapshot-budget',
      critical: true,
      ok: DEFAULT_SNAPSHOT_BUDGET <= CONTEXT_WINDOW_TOKENS,
      detail: `snapshot budget ${DEFAULT_SNAPSHOT_BUDGET} tok of ${CONTEXT_WINDOW_TOKENS} context`,
    },
    {
      id: 'hybridbench-catalog',
      critical: true,
      ok: catalog.passed,
      detail: `HybridBench-25 catalog checks ${catalog.checks.filter((check) => check.ok).length}/${catalog.checks.length} passed (catalog only; no measured scores)`,
    },
    {
      id: 'demo-adapter',
      critical: true,
      ok: adapterHealth?.ok ?? false,
      detail: adapterHealth?.detail ?? 'unavailable',
    },
    {
      id: 'restricted-cdp-driver',
      critical: false,
      ok: false,
      status: 'not-configured',
      detail: 'Opt in with axion mcp --browser URL, optionally with --cdp http://127.0.0.1:9222.',
    },
    {
      id: 'desktop-ax-uia-driver',
      critical: false,
      ok: false,
      status: 'not-configured',
      detail: 'Phase 1 integration point: macOS AX / Windows UIA background driver.',
    },
    {
      id: 'local-vlm',
      critical: false,
      ok: false,
      status: 'demo-fixture-only',
      detail: 'No Qwen3-VL/PolyStrata endpoint configured; demo uses DemoVisionAdapter fixture.',
    },
  ];
  const report = {
    command: 'doctor',
    ok: checks.filter((check) => check.critical).every((check) => check.ok),
    version: SERVER_VERSION,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    config: {
      contextWindowTokens: CONTEXT_WINDOW_TOKENS,
      snapshotBudgetTokens: DEFAULT_SNAPSHOT_BUDGET,
      roiLongEdge: [ROI_MIN_LONG_EDGE, ROI_MAX_LONG_EDGE],
      t2MaxInteractive: T2_MAX_INTERACTIVE,
      t3ConsecutiveFailures: T3_CONSECUTIVE_FAILURES,
    },
    tools: [...TOOL_NAMES],
    checks,
    boundaries: [
      'Browser mode requires explicit opt-in. Desktop control is not configured.',
      'No real cookies, credentials, files, browser tabs or desktop apps are accessed by demo/doctor.',
    ],
  };
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`axion doctor: ${report.ok ? 'OK' : 'FAILED'}`);
    for (const check of checks) console.log(`${check.ok ? '✓' : '○'} ${check.id}: ${check.detail}`);
  }
  return report.ok ? 0 : 1;
}

function runBench(args: string[]): number {
  const reproduce = args.includes('--reproduce');
  const json = args.includes('--json');
  const report = runCatalogCheck();
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`HybridBench-25 catalogue self-check: ${report.passed ? 'PASS' : 'FAIL'}`);
    console.log(
      `  ${report.counts.tasks} tasks · ${report.counts.categories} categories · ${report.counts.sandbox} sandbox + ${report.counts.publicNative} public-native · ${report.counts.metrics} metrics · ${report.counts.ablations} ablations · ${report.counts.externalBaselines} baselines`,
    );
    for (const check of report.checks) {
      console.log(`  ${check.ok ? '✓' : '✗'} ${check.id}: ${check.detail}`);
    }
    console.log(`\n  ${report.note}`);
    console.log('  Reported agent scores: null (not measured).');
  }
  if (reproduce) {
    const out = resolve(process.cwd(), 'bench-artifacts', 'hybridbench-25-catalog-check.json');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    if (!json) console.log(`\n  wrote ${out}`);
  }
  return report.passed ? 0 : 1;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case 'mcp': {
      const { values } = parseArgs({ args, options: {
        browser: { type: 'string' }, cdp: { type: 'string' },
        executable: { type: 'string' }, headed: { type: 'boolean' },
      } });
      if (!args.length) {
        await runStdioMcpServer(createDemoEngine());
        return;
      }
      if (!values.browser || (values.cdp !== undefined && (values.executable || values.headed))) {
        throw new Error('Specify --browser URL and choose either CDP or a new browser');
      }
      const adapter = await BrowserAdapter.open({
        url: values.browser, cdp: values.cdp, executablePath: values.executable, headless: !values.headed,
      });
      const close = () => { void adapter.close().catch(() => {}); };
      process.stdin.once('end', close);
      process.once('SIGTERM', close);
      process.once('SIGINT', close);
      try {
        await runStdioMcpServer(new AxionEngine({ adapter }));
      } catch (error) {
        await adapter.close();
        throw error;
      }
      return;
    }
    case 'demo': {
      await runDemo();
      return;
    }
    case 'doctor': {
      process.exitCode = await runDoctor(args.includes('--json'));
      return;
    }
    case 'bench': {
      process.exitCode = runBench(args);
      return;
    }
    case '--version':
    case '-v': {
      console.log(SERVER_VERSION);
      return;
    }
    case '--help':
    case '-h':
    case undefined: {
      console.log(USAGE);
      process.exitCode = command === undefined ? 1 : 0;
      return;
    }
    default: {
      console.error(`Unknown command: ${command}\n`);
      console.error(USAGE);
      process.exitCode = 1;
    }
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});
