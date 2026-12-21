import type { Locator, Page } from 'playwright-core';
import { ACTIONABLE_ROLES, CAPTCHA_PATTERN, HIGH_RISK_PATTERN } from '../constants.js';
import type { RawElement, Box } from '../types.js';

interface AriaNode {
  ref?: string;
  role: string;
  name?: string;
  text?: string;
  box?: Box;
  disabled?: boolean;
  checked?: boolean;
  expanded?: boolean;
  pressed?: boolean;
  children?: (AriaNode | string)[];
}

export interface BrowserTarget {
  locator: Locator;
  destination?: string;
  method?: string;
  newWindow: boolean;
  signature: string;
}

const landmarks = new Set(['heading', 'dialog', 'alertdialog', 'alert', 'menu', 'status']);
const regions = new Set(['navigation', 'banner', 'main', 'form', 'dialog', 'contentinfo']);

function controls(nodes: (AriaNode | string)[], region = 'main'): { node: AriaNode; region: string }[] {
  return nodes.flatMap(node => {
    if (typeof node === 'string' || node.role === 'iframe') return [];
    const next = regions.has(node.role) ? (node.name || node.role).slice(0, 80) : region;
    const keep = ACTIONABLE_ROLES.has(node.role) || landmarks.has(node.role) ||
      CAPTCHA_PATTERN.test(node.name ?? '');
    const children = controls(node.children ?? [], next);
    return keep && node.ref && node.box?.width && node.box.height ? [{ node, region: next }, ...children] : children;
  });
}

// Executed in the page. Never pass through ARIA text from an editable field.
export function readControl(el: Element) {
  const rect = el.getBoundingClientRect();
  const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
  const input = el instanceof HTMLInputElement;
  const editable = input || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
  const secret = (input && ['password', 'file'].includes(el.type)) ||
    /password|one-time-code|cc-/i.test(el.getAttribute('autocomplete') ?? '');
  const submit = (input || el instanceof HTMLButtonElement) && ['submit', 'image'].includes(el.type);
  const form = submit ? el.form : null;
  const link = el.closest('a[href]');
  const anchor = link instanceof HTMLAnchorElement ? link : null;
  return {
    type: input ? el.type : undefined,
    role: el.getAttribute('role'),
    label: el.getAttribute('aria-label') || (el instanceof HTMLButtonElement || anchor ? el.textContent : undefined),
    secret,
    value: secret ? undefined : editable ? el.value :
      el instanceof HTMLElement && el.isContentEditable ? el.innerText : undefined,
    checked: input && ['checkbox', 'radio'].includes(el.type) ? el.checked : undefined,
    readonly: el.matches('[readonly], [aria-readonly="true"]'),
    required: el.matches('[required], [aria-required="true"]'),
    disabled: el.matches(':disabled, [aria-disabled="true"], [inert] *'),
    focused: el === document.activeElement,
    topmost: !!hit && el.contains(hit),
    id: el.id,
    controls: el.getAttribute('aria-controls') ?? '',
    hint: [el.id, el.getAttribute('name'), el.getAttribute('title'), el.getAttribute('placeholder')].join(' '),
    destination: anchor?.href ?? (form && submit ? (el.hasAttribute('formaction') ? el.formAction : form.action) : undefined),
    method: form && submit ? (el.hasAttribute('formmethod') ? el.formMethod : form.method).toUpperCase() : undefined,
    target: anchor?.target || (submit && el.formTarget) || form?.target || document.querySelector('base')?.target || '',
    download: !!anchor?.hasAttribute('download'),
  };
}

export async function readPage(page: Page, prefix: string) {
  const tree = await page.locator('body').ariaSnapshotJSON({ mode: 'ai', boxes: true, timeout: 3000 }) as AriaNode[];
  const targets = new Map<string, BrowserTarget>();
  const items = controls(tree);
  const elements: RawElement[] = [];
  // Keep the fan-out bounded on large forms. Resolve only refs from our own snapshot.
  for (let i = 0; i < items.length; i += 32) {
    const batch = await Promise.all(items.slice(i, i + 32).map(async ({ node, region }): Promise<RawElement> => {
      const ref = prefix + node.ref;
      const locator = page.getByRef(node.ref!);
      const dom = await locator.evaluate(readControl, undefined, { timeout: 1000 });
      const name = node.name || (landmarks.has(node.role) ? node.text : undefined);
      const captcha = CAPTCHA_PATTERN.test(dom.hint);
      targets.set(ref, {
        locator, destination: dom.destination, method: dom.method, signature: JSON.stringify(dom),
        newWindow: dom.download || !!(dom.target && dom.target.toLowerCase() !== '_self'),
      });
      return {
        ref, role: node.role, region, name: captcha ? 'CAPTCHA' : name,
        box: node.box, inputType: dom.type, value: dom.value, checked: dom.checked ?? node.checked,
        enabled: !node.disabled && !dom.disabled, focused: dom.focused, required: dom.required,
        readonly: dom.readonly, topmost: dom.topmost, keep: true,
        highRisk: dom.secret || HIGH_RISK_PATTERN.test(dom.hint + ' ' + (dom.label ?? '')),
        iconOnly: !name && node.role === 'button',
        attributes: { id: dom.id, controls: dom.controls, captcha, expanded: !!node.expanded, pressed: !!node.pressed },
      };
    }));
    elements.push(...batch);
  }
  // Canvas may have no accessibility node. Never expose controls inside child frames.
  const meta = await page.evaluate(() => ({
    title: document.title,
    viewport: { width: innerWidth, height: innerHeight },
    visuals: Array.from(document.querySelectorAll<HTMLElement>('canvas, iframe')).map((el, i) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') || el.title || el.id;
      return { box: { x, y, width, height }, role: el.localName, name, i,
        hint: el.getAttribute('src')?.slice(0, 160) };
    }).filter(entry => entry.box.width && entry.box.height),
  }));
  for (const item of meta.visuals) {
    elements.push({ ref: prefix + 'v' + item.i, role: item.role, box: item.box, visual: item.role,
      name: CAPTCHA_PATTERN.test(item.hint ?? '') ? 'CAPTCHA' : item.name });
  }
  return { targets, elements, viewport: meta.viewport, title: meta.title };
}
