import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HumanInputGuard,
  TOOL_NAMES,
  checkUrlAgainstPolicy,
  defaultBrowserPolicy,
  forbiddenToolNames,
  normalizeOrigin,
  validateBrowserPolicy,
} from '../dist/index.js';

test('browser policy is deny-by-default, blocks file:// and requires exact allowed origins', () => {
  assert.equal(normalizeOrigin('https://app.example.test/path?q=1'), 'https://app.example.test');
  assert.equal(normalizeOrigin('file:///etc/passwd'), null);
  const policy = defaultBrowserPolicy(['https://app.example.test']);
  assert.equal(checkUrlAgainstPolicy('https://app.example.test/form', policy).allowed, true);
  assert.equal(checkUrlAgainstPolicy('https://evil.example.test/form', policy).allowed, false);
  assert.equal(checkUrlAgainstPolicy('file:///C:/Windows/win.ini', policy).allowed, false);
  assert.equal(checkUrlAgainstPolicy('https://app.example.test/form', { ...policy, allowedOrigins: [] }).allowed, false);
  assert.equal(policy.allowGlobalCookieExport, false);
  assert.equal(policy.allowFileUrls, false);
  assert.equal(validateBrowserPolicy(policy).length, 0);
});

test('policy validation catches unsafe driver settings and shell-like tools', () => {
  const policy = defaultBrowserPolicy(['https://app.example.test']);
  const violations = validateBrowserPolicy({
    ...policy,
    allowFileUrls: true,
    allowGlobalCookieExport: true,
    allowShellTool: true,
    allowedOrigins: ['*'],
  }).map((violation) => violation.rule);
  assert.deepEqual(violations.sort(), ['file-url', 'global-cookies', 'shell', 'wildcard-origin'].sort());
  assert.deepEqual(forbiddenToolNames(['observe', 'act_batch', 'run_shell', 'bash', 'read_file']), ['run_shell', 'bash']);
  assert.deepEqual(forbiddenToolNames([...TOOL_NAMES]), []);
});

test('HumanInputGuard yields during the cooldown and resumes afterwards', () => {
  const guard = new HumanInputGuard(800);
  guard.noteHumanInput(1000);
  assert.equal(guard.shouldYield(1200), true);
  assert.equal(guard.remainingMs(1200), 600);
  assert.equal(guard.shouldYield(1800), false);
  assert.equal(guard.remainingMs(1800), 0);
});
