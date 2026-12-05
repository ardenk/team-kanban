import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { fake } from './fakeSupabase';

// Every test file gets the in-memory fake instead of the real client: nothing here can reach Supabase.
vi.mock('../supabase', async () => {
  const m = await import('./fakeSupabase');
  return { supabase: m.supabase };
});

beforeEach(() => {
  fake.reset();
  window.history.replaceState(null, '', '/');
  document.title = '';
  document.body.removeAttribute('style');
  // jsdom has no layout, so offsetParent is always null; the modal's focus trap relies on it.
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get() {
      return this.parentNode;
    },
  });
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

afterEach(() => {
  cleanup();
  document.getElementById('root')?.remove();
});
