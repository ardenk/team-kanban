import { useSyncExternalStore } from 'react';

/** Tiny client-side router: two routes, history API, no dependency. */
export type Route = { name: 'boards' } | { name: 'board'; id: string } | { name: 'not-found' };

export function parseRoute(pathname: string): Route {
  if (pathname === '/' || pathname === '') return { name: 'boards' };
  const m = pathname.match(/^\/boards\/([0-9a-f-]{36})\/?$/i);
  if (m) return { name: 'board', id: m[1] };
  return { name: 'not-found' };
}

const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', fn);
  };
}

export function navigate(path: string, { replace = false } = {}) {
  if (path === window.location.pathname) return;
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  listeners.forEach((fn) => fn());
  window.scrollTo(0, 0);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function useRoute(): Route {
  return parseRoute(usePathname());
}

export const paths = {
  boards: () => '/',
  board: (id: string) => `/boards/${id}`,
};
