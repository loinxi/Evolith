/**
 * Small, testable policy helpers for the least-privilege boundary (§3.4).
 * Real CDP / MV3 / AX / UIA drivers are still integration points; these helpers
 * define the checks a driver must apply before attaching or dispatching.
 */

export interface SafeBrowserPolicy {
  /** Exact origins, e.g. https://app.example.com (no wildcard by default). */
  allowedOrigins: string[];
  allowFileUrls: boolean;
  allowGlobalCookieExport: boolean;
  allowShellTool: boolean;
}

export function defaultBrowserPolicy(allowedOrigins: string[]): SafeBrowserPolicy {
  return {
    allowedOrigins: allowedOrigins.map((origin) => normalizeOrigin(origin)).filter((origin): origin is string => Boolean(origin)),
    allowFileUrls: false,
    allowGlobalCookieExport: false,
    allowShellTool: false,
  };
}

export function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export interface UrlPolicyResult {
  allowed: boolean;
  reason: string;
}

/** Per-site allowlist check. `file://` is always blocked, even if listed. */
export function checkUrlAgainstPolicy(url: string, policy: SafeBrowserPolicy): UrlPolicyResult {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { allowed: false, reason: 'invalid URL' };
  }
  if (parsed.protocol === 'file:') {
    return { allowed: false, reason: 'file:// URLs are blocked by policy' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { allowed: false, reason: `unsupported protocol ${parsed.protocol}` };
  }
  if (policy.allowedOrigins.length === 0) {
    return { allowed: false, reason: 'empty allowed_origins allowlist (deny by default)' };
  }
  if (!policy.allowedOrigins.includes(parsed.origin)) {
    return { allowed: false, reason: `origin ${parsed.origin} is not in allowed_origins` };
  }
  return { allowed: true, reason: 'origin is explicitly allowed' };
}

export interface PolicyViolation {
  rule: string;
  detail: string;
}

/**
 * Validate the browser-side profile before a driver attaches. The reference
 * profile intentionally forbids global cookie export, file access and shell.
 */
export function validateBrowserPolicy(policy: SafeBrowserPolicy): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  if (policy.allowFileUrls) violations.push({ rule: 'file-url', detail: 'file:// URLs must be blocked' });
  if (policy.allowGlobalCookieExport) {
    violations.push({ rule: 'global-cookies', detail: 'Network.getAllCookies export must be unavailable' });
  }
  if (policy.allowShellTool) violations.push({ rule: 'shell', detail: 'no generic Shell/Bash tool is allowed' });
  const normalized = policy.allowedOrigins.map((origin) => normalizeOrigin(origin) ?? origin);
  if (normalized.length === 0) {
    violations.push({ rule: 'empty-allowlist', detail: 'attach only after explicit allowed_origins are granted' });
  }
  if (policy.allowedOrigins.some((origin) => origin.includes('*'))) {
    violations.push({ rule: 'wildcard-origin', detail: 'wildcards are not accepted by the reference policy' });
  }
  return violations;
}

const FORBIDDEN_TOOL_NAME = /(^|[-_])(shell|bash|powershell|cmd|exec|run_command)([-_]|$)/i;

/** Reject any MCP tool surface that would expose a generic shell primitive. */
export function forbiddenToolNames(toolNames: string[]): string[] {
  return toolNames.filter((name) => FORBIDDEN_TOOL_NAME.test(name));
}

/** Tracks recent physical input so a desktop driver can yield immediately. */
export class HumanInputGuard {
  private lastHumanInputAt = Number.NEGATIVE_INFINITY;

  constructor(readonly cooldownMs = 800) {}

  noteHumanInput(nowMs = Date.now()): void {
    this.lastHumanInputAt = nowMs;
  }

  /** True while a synthetic input dispatch should yield to the human. */
  shouldYield(nowMs = Date.now()): boolean {
    return nowMs - this.lastHumanInputAt < this.cooldownMs;
  }

  /** Milliseconds until dispatch may resume; zero means clear. */
  remainingMs(nowMs = Date.now()): number {
    return Math.max(0, this.cooldownMs - (nowMs - this.lastHumanInputAt));
  }
}
