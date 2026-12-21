import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// Browser features that jsdom does not have
window.matchMedia = ((query: string) => ({
  matches: query.includes('min-width'), // desktop, light theme
  addEventListener: () => {},
  removeEventListener: () => {},
})) as never;
// Current Chrome returns a promise from scrollTo
window.scrollTo = vi.fn(() => Promise.resolve()) as never;
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
document.elementFromPoint = () => null;
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
URL.createObjectURL = () => 'blob:preview';
URL.revokeObjectURL = () => {};
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.className = '';
});
