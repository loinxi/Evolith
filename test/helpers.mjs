import { compileSnapshot } from '../dist/index.js';

export const VIEWPORT = { width: 1280, height: 800 };

export function raw(elements, extra = {}) {
  return {
    epoch: 1,
    url: 'https://example.test/form',
    title: 'Fixture',
    viewport: VIEWPORT,
    elements,
    ...extra,
  };
}

export function el(ref, role, name, extra = {}) {
  return { ref, role, ...(name !== undefined ? { name } : {}), ...extra };
}

export function snap(input, options = {}) {
  return compileSnapshot(input, { view: 'compact', ...options });
}

export function box(x = 100, y = 100, width = 160, height = 32) {
  return { x, y, width, height };
}

export function pixels(fill = 100, width = 10, height = 10) {
  return { width, height, gray: Array.from({ length: width * height }, () => fill) };
}
