import { useSyncExternalStore } from 'react';

/** Tiny client-side router: two routes, history API, no dependency. */
export type Route =
  | { name: 'boards' } // "/": the boards list when signed in, the landing page when not
  | { name: 'board'; id: string }
  | { name: 'signin' }
  | { name: 'signup' }
  | { name: 'not-found' };

export function parseRoute(pathname: string): Route {
  if (pathname === '/' || pathname === '') return { name: 'boards' };
  if (pathname === '/signin') return { name: 'signin' };
  if (pathname === '/signup') return { name: 'signup' };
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
  signin: () => '/signin',
  signup: () => '/signup',
  board: (id: string) => `/boards/${id}`,
};
