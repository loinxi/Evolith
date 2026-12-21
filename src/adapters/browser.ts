import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type CDPSession, type Dialog, type Frame, type Page } from 'playwright-core';
import { checkUrlAgainstPolicy, defaultBrowserPolicy, normalizeOrigin } from '../core/policy.js';
import { preflightStep } from '../core/preflight.js';
import { detectHitlCandidates } from '../core/hitl.js';
import type { ActionStep, Box, ComputerAdapter, NetworkEvent, RawObservation } from '../types.js';
import { readControl, readPage, type BrowserTarget } from './browser-state.js';
import { trackSubmit } from './browser-network.js';

export interface BrowserOptions {
  /** Exact starting URL. Only this origin is authorized. */
  url: string;
  /** Attach to one existing tab on a local debugging endpoint instead of launching. */
  cdp?: string;
  executablePath?: string;
  headless?: boolean;
}

function localEndpoint(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('CDP requires a loopback HTTP endpoint with an explicit port');
  }
  return url.origin;
}

function installedChannel() {
  if (process.platform === 'win32') {
    const folders = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA];
    const installed = (path: string) => folders.some(dir => dir && existsSync(join(dir, path)));
    if (!installed('Google/Chrome/Application/chrome.exe') && installed('Microsoft/Edge/Application/msedge.exe')) {
      return 'msedge';
    }
  }
  return 'chrome';
}

export class BrowserAdapter implements ComputerAdapter {
  readonly name = 'Evolith Chromium';
  readonly kind = 'browser';
  readonly manualHandoff = true;
  private epoch = 0;
  private revision = '';
  private generation = 0;
  private targets = new Map<string, BrowserTarget>();
  private previous?: RawObservation;
  private network: NetworkEvent[] = [];
  private interruption?: string;
  private readonly policy;

  private constructor(private browser: Browser, private page: Page, private session: CDPSession, origin: string) {
    this.policy = defaultBrowserPolicy([origin]);
  }

  static async open(options: BrowserOptions): Promise<BrowserAdapter> {
    const origin = normalizeOrigin(options.url);
    if (!origin || origin.includes('*')) throw new Error('An explicit HTTP(S) URL is required');
    const start = new URL(options.url);
    if (start.username || start.password) throw new Error('Credentials in URLs are not allowed');
    const browser = options.cdp !== undefined
      ? await chromium.connectOverCDP(localEndpoint(options.cdp), { noDefaults: true, timeout: 5000 })
      : await chromium.launch({ headless: options.headless ?? true, executablePath: options.executablePath,
          channel: options.executablePath ? undefined : installedChannel(), chromiumSandbox: true });
    try {
      let page: Page;
      if (options.cdp !== undefined) {
        const matches = browser.contexts().flatMap(c => c.pages()).filter(p => p.url() === start.href);
        if (matches.length !== 1) throw new Error('CDP requires exactly one tab matching the authorized URL');
        page = matches[0];
      } else {
        page = await browser.newPage({ acceptDownloads: false, serviceWorkers: 'block' });
      }
      const session = await page.context().newCDPSession(page);
      const adapter = new BrowserAdapter(browser, page, session, origin);
      await adapter.guard();
      if (options.cdp === undefined) {
        await page.goto(start.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
      }
      adapter.check(page.url());
      return adapter;
    } catch (error) {
      await browser.close();
      throw error;
    }
  }

  private check(url: string) {
    const result = checkUrlAgainstPolicy(url, this.policy);
    if (!result.allowed) throw new Error(result.reason);
  }

  private navigated = (frame: Frame) => {
    if (frame !== this.page.mainFrame()) return;
    this.generation++;
    this.targets.clear();
  };

  private dialog = (dialog: Dialog) => {
    this.interruption = 'Native ' + dialog.type() + ' interrupted the action';
    void dialog.dismiss().catch(() => {});
  };

  private async guard() {
    this.page.on('framenavigated', this.navigated);
    this.page.on('dialog', this.dialog);
    // CDP pauses each document request including redirect hops on this tab.
    this.session.on('Fetch.requestPaused', event => {
      const allowed = checkUrlAgainstPolicy(event.request.url, this.policy).allowed;
      if (!allowed) this.interruption = 'Blocked out-of-scope document request';
      const args = { requestId: event.requestId };
      const result = allowed ? this.session.send('Fetch.continueRequest', args)
        : this.session.send('Fetch.failRequest', { ...args, errorReason: 'BlockedByClient' });
      void result.catch(() => {});
    });
    await this.session.send('Fetch.enable', { patterns: [{ resourceType: 'Document', requestStage: 'Request' }] });
  }

  async observe(): Promise<RawObservation> {
    const url = new URL(this.page.url());
    this.check(url.href);
    const generation = this.generation;
    const { targets, ...view } = await readPage(this.page, 'd' + generation + '-');
    if (generation !== this.generation || this.page.url() !== url.href) throw new Error('Document changed during observation');
    // A form action or link destination can change without changing its accessible name.
    const signatures = view.elements.map(el => targets.get(el.ref)?.signature);
    const revision = JSON.stringify([generation, url.href, view, signatures]);
    if (revision !== this.revision) this.epoch++;
    this.revision = revision;
    this.targets = targets;
    const result: RawObservation = {
      ...view, epoch: this.epoch, url: url.origin + url.pathname, application: this.name,
      focusedRef: view.elements.find(el => el.focused)?.ref,
      network: this.network, interruption: this.interruption, strictClickEvidence: true,
    };
    this.previous = result;
    this.network = [];
    this.interruption = undefined;
    return result;
  }

  async perform(step: ActionStep) {
    this.check(this.page.url());
    const target = this.targets.get(step.ref);
    const state = this.previous;
    if (!target || !state) throw new Error('Unknown or stale browser ref');
    const check = preflightStep(step, state);
    if (!check.ok) throw new Error(check.code);
    if (detectHitlCandidates(state, [step]).length) throw new Error('Manual browser action required');
    if (target.destination) this.check(target.destination);
    if (target.newWindow) throw new Error('New windows and downloads are outside this tab');
    const options = { timeout: 3000 };
    const locator = target.locator;
    const current = await locator.evaluate(readControl, undefined, options);
    if (this.targets.get(step.ref) !== target || JSON.stringify(current) !== target.signature) {
      throw new Error('Target changed since observation. Observe again before acting.');
    }
    this.check(this.page.url());
    this.network = [];
    switch (step.op) {
      case 'click':
        this.network = await trackSubmit(this.page, target, () => locator.click(options));
        break;
      case 'fill': await locator.fill(step.value!, options); break;
      case 'select': await locator.selectOption({ value: step.value! }, options); break;
      case 'check': await locator.check(options); break;
      case 'uncheck': await locator.uncheck(options); break;
    }
    this.check(this.page.url());
    if (this.interruption) throw new Error(this.interruption);
  }

  async captureRoi(clip: Box) {
    this.check(this.page.url());
    const generation = this.generation;
    const mask = [
      'iframe', 'input[type=password]', 'input[type=file]', '[autocomplete*="password" i]',
      '[autocomplete*="cc-" i]', '[autocomplete*="one-time-code" i]',
    ];
    const png = await this.page.screenshot({
      type: 'png', clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height }, scale: 'css', timeout: 3000,
      mask: [this.page.locator(mask.join(', '))],
    });
    this.check(this.page.url());
    if (generation !== this.generation) throw new Error('Document changed during capture');
    return png.toString('base64');
  }

  async close() {
    this.page.off('framenavigated', this.navigated);
    this.page.off('dialog', this.dialog);
    await this.session.detach().catch(() => {});
    // For connectOverCDP this disconnects the client without closing the user's tab.
    await this.browser.close();
  }
}
