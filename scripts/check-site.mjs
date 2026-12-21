import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}

const requiredFiles = [
  'index.html',
  'styles.css',
  'intro.css',
  'app.js',
  'wave.js',
  'axion.svg',
  'layers.svg',
  'geist.woff2',
  'Geist-LICENSE.txt',
];

for (const name of requiredFiles) {
  check(existsSync(join(dist, name)), `missing dist/${name}`);
}

const html = readFileSync(join(dist, 'index.html'), 'utf8');
check(/<html lang="zh-CN">/.test(html), 'html lang must be zh-CN');
check(html.includes('<title>Axion · 桌面与浏览器混合执行引擎</title>'), 'unexpected page title');

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
for (const id of ['overview', 'about', 'cases', 'engine', 'benchmarks', 'playground']) {
  check(ids.has(id), `missing section #${id}`);
}

const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
const checkedLocal = new Set();
const checkedFragments = new Set();
const external = new Set();

for (const ref of refs) {
  if (ref.startsWith('#')) {
    checkedFragments.add(ref.slice(1));
    check(ids.has(ref.slice(1)), `broken fragment reference ${ref}`);
  } else if (/^https?:/.test(ref)) {
    external.add(ref);
  } else if (/^data:/.test(ref)) {
    // inline/data reference; nothing to verify on disk
  } else {
    const target = resolve(dist, ref);
    checkedLocal.add(ref);
    check(existsSync(target), `missing local asset referenced by index.html: ${ref}`);
  }
}

for (const cssName of ['styles.css', 'intro.css']) {
  const css = readFileSync(join(dist, cssName), 'utf8');
  for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const ref = match[1];
    if (ref.startsWith('data:') || /^https?:/.test(ref)) continue;
    checkedLocal.add(ref);
    check(existsSync(resolve(dist, ref)), `missing CSS asset ${ref} referenced by ${cssName}`);
  }
}

const app = readFileSync(join(dist, 'app.js'), 'utf8');
check(app.includes('https://github.com/loinxi/Axion'), 'GitHub repository link missing from app.js');
check(!app.includes('当前官网尚未关联项目仓库'), 'stale repository placeholder in app.js');
check(html.includes('data-panel="repository"'), 'GitHub repository entry missing from header');

for (const file of ['app.js', 'wave.js']) {
  try {
    execFileSync(process.execPath, ['--check', join(dist, file)], { stdio: 'pipe' });
  } catch (error) {
    errors.push(`${file} syntax check failed: ${error.stderr?.toString().trim() || error.message}`);
  }
}

if (errors.length) {
  console.error('Axion static site check failed:');
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}

console.log('Axion static site OK');
console.log(`  required files : ${requiredFiles.length}`);
console.log(`  local assets   : ${[...checkedLocal].join(', ')}`);
console.log(`  fragments      : ${[...checkedFragments].sort().join(', ')}`);
console.log(`  external links : ${[...external].join(', ')}`);
