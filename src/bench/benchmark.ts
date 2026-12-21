import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface HybridBenchCategory {
  id: string;
  name: string;
  english: string;
  tasks: number;
  evaluator: string;
  acceptance: string;
}

export interface HybridBenchTask {
  id: string;
  category: string;
  title: string;
  description: string;
  source: 'sandbox' | 'public-native';
  evaluator: string;
  acceptance: string;
}

export interface HybridBenchManifest {
  id: string;
  version: string;
  status: string;
  note: string;
  totalTasks: number;
  sources: { sandbox: number; 'public-native': number };
  categories: HybridBenchCategory[];
  tasks: HybridBenchTask[];
  metrics: { id: string; name: string; description: string }[];
  ablations: { id: string; name: string; description: string }[];
  externalBaselines: { name: string; scope: string }[];
}

export interface CatalogCheck {
  id: string;
  ok: boolean;
  detail: string;
}

export interface CatalogReport {
  benchmark: string;
  manifestVersion: string;
  manifestStatus: string;
  stage: 'catalog-check-only';
  note: string;
  measuredScores: null;
  generatedAt: string;
  passed: boolean;
  checks: CatalogCheck[];
  counts: {
    tasks: number;
    categories: number;
    sandbox: number;
    publicNative: number;
    metrics: number;
    ablations: number;
    externalBaselines: number;
  };
}

const DEFAULT_MANIFEST_URL = new URL('../../benchmarks/hybridbench-25.json', import.meta.url);

export function loadHybridBenchManifest(path = fileURLToPath(DEFAULT_MANIFEST_URL)): HybridBenchManifest {
  return JSON.parse(readFileSync(path, 'utf8')) as HybridBenchManifest;
}

export function validateHybridBenchManifest(manifest: HybridBenchManifest): CatalogCheck[] {
  const checks: CatalogCheck[] = [];
  const add = (id: string, ok: boolean, detail: string) => checks.push({ id, ok, detail });

  add(
    'task-count',
    manifest.tasks.length === 25 && manifest.totalTasks === 25,
    `tasks=${manifest.tasks.length}, declared=${manifest.totalTasks} (expected 25)`,
  );
  add('category-count', manifest.categories.length === 5, `categories=${manifest.categories.length}`);
  add('five-per-category', manifest.categories.every((category) => category.tasks === 5), 'declared 5 tasks per category');

  const categoryIds = new Set(manifest.categories.map((category) => category.id));
  const byCategory = new Map<string, number>();
  for (const task of manifest.tasks) byCategory.set(task.category, (byCategory.get(task.category) ?? 0) + 1);
  add(
    'category-membership',
    [...categoryIds].every((id) => byCategory.get(id) === 5) && byCategory.size === 5,
    [...byCategory.entries()].map(([id, count]) => `${id}:${count}`).join(', '),
  );

  const ids = manifest.tasks.map((task) => task.id);
  add('unique-ids', new Set(ids).size === ids.length, `unique=${new Set(ids).size}/${ids.length}`);
  add(
    'id-prefix',
    manifest.tasks.every((task) => task.id.startsWith(`HB-${task.category}`)),
    'every id is HB-<category><number>',
  );

  const sandbox = manifest.tasks.filter((task) => task.source === 'sandbox').length;
  const publicNative = manifest.tasks.filter((task) => task.source === 'public-native').length;
  add(
    'source-split',
    sandbox === manifest.sources.sandbox &&
      publicNative === manifest.sources['public-native'] &&
      sandbox === 18 &&
      publicNative === 7,
    `sandbox=${sandbox}, public-native=${publicNative} (expected 18 + 7)`,
  );

  const evaluatorMap = new Map(manifest.categories.map((category) => [category.id, category.evaluator]));
  add(
    'evaluator-links',
    manifest.tasks.every((task) => evaluatorMap.get(task.category) === task.evaluator),
    'each task uses its category deterministic evaluator id',
  );
  add(
    'task-fields',
    manifest.tasks.every(
      (task) => task.title.length > 0 && task.description.length > 0 && task.acceptance.length > 0,
    ),
    'every task has title/description/acceptance',
  );

  add('metric-count', manifest.metrics.length === 6, `metrics=${manifest.metrics.length} (expected 6)`);
  add('ablation-count', manifest.ablations.length === 5, `ablations=${manifest.ablations.length} (expected 5)`);
  add(
    'baseline-count',
    manifest.externalBaselines.length === 3,
    `externalBaselines=${manifest.externalBaselines.length} (expected 3)`,
  );
  add(
    'explicit-stage',
    manifest.status === 'catalog-draft' && manifest.note.toLowerCase().includes('no measured scores'),
    'catalogue is explicitly marked draft and claims no measured scores',
  );
  return checks;
}

/**
 * Reproducible catalogue + evaluator-contract self-check.
 *
 * This is deliberately NOT an agent run: the 25 sandbox apps, native drivers
 * and a model runner are Phase 1 work. It validates that the frozen catalogue
 * has the shape required by the proposal and prints no invented SR/FSR.
 */
export function runCatalogCheck(manifest = loadHybridBenchManifest()): CatalogReport {
  const checks = validateHybridBenchManifest(manifest);
  const sandbox = manifest.tasks.filter((task) => task.source === 'sandbox').length;
  const publicNative = manifest.tasks.filter((task) => task.source === 'public-native').length;
  return {
    benchmark: manifest.id,
    manifestVersion: manifest.version,
    manifestStatus: manifest.status,
    stage: 'catalog-check-only',
    note: 'Catalogue validation only. No agent/model scored run has been performed; measuredScores is null by design.',
    measuredScores: null,
    generatedAt: new Date().toISOString(),
    passed: checks.every((check) => check.ok),
    checks,
    counts: {
      tasks: manifest.tasks.length,
      categories: manifest.categories.length,
      sandbox,
      publicNative,
      metrics: manifest.metrics.length,
      ablations: manifest.ablations.length,
      externalBaselines: manifest.externalBaselines.length,
    },
  };
}

/** Absolute path to the bundled manifest, resolved from dist/bench at runtime. */
export function defaultManifestPath(): string {
  return fileURLToPath(DEFAULT_MANIFEST_URL);
}
