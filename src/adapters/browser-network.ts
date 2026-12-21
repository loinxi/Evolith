import type { Page, Request } from 'playwright-core';
import { setTimeout as delay } from 'node:timers/promises';
import type { NetworkEvent } from '../types.js';
import type { BrowserTarget } from './browser-state.js';

async function receipt(request: Request): Promise<NetworkEvent> {
  const url = new URL(request.url());
  const base = { url: url.origin + url.pathname, method: request.method(), resourceType: request.resourceType() };
  const response = await request.response();
  if (!response) return { ...base, status: 0, ok: false };
  const status = response.status();
  const headers = response.headers();
  let ok = response.ok();
  if (ok && /json/i.test(headers['content-type'] ?? '')) {
    try {
      const body = await response.json();
      ok = body?.success !== false && body?.ok !== false && !body?.error;
    } catch {
      ok = false;
    }
  }
  // Do not send request parameters, bodies or server error text to the model.
  return { ...base, status, ok };
}

// Only a request started in this action, matching the submit control's declared
// form endpoint and verb, can prove a write. Analytics/polling are not receipts.
export async function trackSubmit(page: Page, target: BrowserTarget, click: () => Promise<void>) {
  const pending: Promise<NetworkEvent>[] = [];
  const capture = (request: Request) => {
    if (!target.destination || !target.method || target.method === 'GET' ||
        request.method() !== target.method || request.url() !== target.destination.split('#')[0] ||
        !['fetch', 'xhr', 'document'].includes(request.resourceType()) ||
        request.serviceWorker()) return;
    try {
      if (request.frame() !== page.mainFrame()) return;
    } catch {
      // A pending navigation may have no frame yet. Do not claim it as evidence.
      return;
    }
    pending.push(receipt(request).catch(() => ({ url: 'submission', status: 0, ok: false })));
  };
  page.on('request', capture);
  try {
    await click();
    await delay(120);
  } finally {
    page.off('request', capture);
  }
  if (!pending.length) return [];
  return Promise.race([
    Promise.all(pending),
    delay(3000, [{ url: 'submission', status: 0, ok: false }], { ref: false }),
  ]);
}
