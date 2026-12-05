/**
 * Regression tests for the SEO / page-speed audit and the public landing page + /signin, /signup routes.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import LandingPage from '../pages/LandingPage';
import { navigate, parseRoute, paths } from '../router';
import { fake, seed } from '../test/fakeSupabase';
import { renderInRoot } from '../test/utils';

const root = join(__dirname, '..', '..');
const read = (f: string) => readFileSync(join(root, f), 'utf8');

describe('index.html metadata', () => {
  const html = read('index.html');

  it('declares language, viewport, title and a description of sensible length', () => {
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1.0"/);
    expect(html).toMatch(/<title>Flowboard – Team kanban boards<\/title>/);
    const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)![1];
    expect(description.length).toBeGreaterThan(50);
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('has Open Graph and Twitter card tags', () => {
    for (const tag of ['og:title', 'og:description', 'og:type', 'og:image', 'og:url']) expect(html).toContain(`property="${tag}"`);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
  });

  it('uses a placeholder for absolute URLs that the build fills in (or removes), never a hard-coded host', () => {
    expect(html).toContain('<link rel="canonical" href="__SITE_URL__/" />');
    expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org)[a-z0-9.-]+\.[a-z]{2,}\/(og-image|sitemap)/);
  });

  it('declares light and dark theme colours and colour-scheme', () => {
    expect(html).toContain('name="color-scheme" content="light dark"');
    expect(html).toMatch(/theme-color" content="#[0-9a-f]{6}" media="\(prefers-color-scheme: light\)"/);
    expect(html).toMatch(/theme-color" content="#[0-9a-f]{6}" media="\(prefers-color-scheme: dark\)"/);
  });

  it('applies the saved theme before first paint to avoid a flash', () => {
    expect(html).toContain("localStorage.getItem('flowboard:theme')");
  });
});

describe('crawl rules (vercel.json)', () => {
  const config = JSON.parse(read('vercel.json')) as {
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const robotsFor = (source: string) => config.headers.find((h) => h.source === source)?.headers.find((h) => h.key === 'X-Robots-Tag')?.value;

  it('keeps private boards out of search results', () => {
    expect(robotsFor('/boards/(.*)')).toBe('noindex, nofollow');
  });

  it('keeps the sign-in and sign-up forms out of search results', () => {
    expect(robotsFor('/(signin|signup)')).toBe('noindex');
  });

  it('serves the SPA shell for every client-side route', () => {
    const sources = config.rewrites.map((r) => r.source);
    expect(sources).toEqual(expect.arrayContaining(['/boards/:id', '/signin', '/signup']));
    expect(config.rewrites.every((r) => r.destination === '/index.html')).toBe(true);
  });

  it('caches hashed assets for a year', () => {
    const cache = config.headers.find((h) => h.source === '/assets/(.*)')!.headers[0];
    expect(cache.value).toBe('public, max-age=31536000, immutable');
  });
});

describe('router', () => {
  it('parses every route', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(parseRoute('/')).toEqual({ name: 'boards' });
    expect(parseRoute('')).toEqual({ name: 'boards' });
    expect(parseRoute('/signin')).toEqual({ name: 'signin' });
    expect(parseRoute('/signup')).toEqual({ name: 'signup' });
    expect(parseRoute(`/boards/${id}`)).toEqual({ name: 'board', id });
    expect(parseRoute(`/boards/${id}/`)).toEqual({ name: 'board', id });
  });

  it('treats everything else as not found', () => {
    expect(parseRoute('/boards/not-a-uuid')).toEqual({ name: 'not-found' });
    expect(parseRoute('/boards')).toEqual({ name: 'not-found' });
    expect(parseRoute('/admin')).toEqual({ name: 'not-found' });
    expect(parseRoute('/signin/extra')).toEqual({ name: 'not-found' });
  });

  it('builds paths that parse back to the same route', () => {
    const id = '22222222-2222-4222-8222-222222222222';
    expect(parseRoute(paths.board(id))).toEqual({ name: 'board', id });
    expect(parseRoute(paths.signin())).toEqual({ name: 'signin' });
    expect(parseRoute(paths.signup())).toEqual({ name: 'signup' });
    expect(parseRoute(paths.boards())).toEqual({ name: 'boards' });
  });

  it('navigate pushes history, or replaces it when asked', () => {
    const before = window.history.length;
    navigate('/signin');
    expect(window.location.pathname).toBe('/signin');
    expect(window.history.length).toBe(before + 1);
    navigate('/signup', { replace: true });
    expect(window.location.pathname).toBe('/signup');
    expect(window.history.length).toBe(before + 1);
  });
});

describe('landing page', () => {
  function renderLanding() {
    renderInRoot(<LandingPage />);
  }

  it('has exactly one h1 and a sensible heading outline', () => {
    renderLanding();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Plan your team’s work on one shared board');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(expect.arrayContaining(['What’s in Flowboard', 'How it works']));
  });

  it('sets the page title', () => {
    renderLanding();
    expect(document.title).toBe('Flowboard – Team kanban boards');
  });

  it('links to real /signin and /signup URLs, so they work in a new tab and for crawlers', () => {
    renderLanding();
    const signUps = screen.getAllByRole('link', { name: 'Sign up' });
    const signIns = screen.getAllByRole('link', { name: 'Sign in' });
    expect(signUps.length).toBeGreaterThanOrEqual(2);
    for (const a of signUps) expect(a).toHaveAttribute('href', '/signup');
    for (const a of signIns) expect(a).toHaveAttribute('href', '/signin');
  });

  it('navigates without a page reload on a plain click', async () => {
    renderLanding();
    await userEvent.setup().click(screen.getAllByRole('link', { name: 'Sign up' })[0]);
    expect(window.location.pathname).toBe('/signup');
  });

  it('hides the example board from assistive tech and makes it inert, so it can’t be used', () => {
    renderLanding();
    const preview = document.querySelector('[aria-hidden="true"][inert]')!;
    expect(preview).toBeInTheDocument();
    expect(within(preview as HTMLElement).getAllByRole('heading', { hidden: true, level: 2 })).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Add card' })).not.toBeInTheDocument(); // not exposed
  });

  it('describes the example board in a caption for screen readers', () => {
    renderLanding();
    expect(screen.getByText(/An example board with four columns/)).toBeInTheDocument();
  });

  it('tells visitors it is invite-only', () => {
    renderLanding();
    expect(screen.getAllByText(/invite-only/).length).toBeGreaterThan(0);
  });
});

describe('App routing', () => {
  async function renderAt(path: string) {
    window.history.replaceState(null, '', path);
    fake.supabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    renderInRoot(<App />);
  }
  const signedIn = (email = 'me@example.com') =>
    fake.supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u', email } } }, error: null });

  it('shows the landing page at "/" when signed out', async () => {
    await renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: /Plan your team/ })).toBeInTheDocument();
  });

  it('shows sign-in at /signin', async () => {
    await renderAt('/signin');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Password', pressed: true })).toBeInTheDocument();
    expect(document.title).toBe('Sign in – Flowboard');
  });

  it('opens on the Sign up tab at /signup', async () => {
    await renderAt('/signup');
    expect(await screen.findByRole('button', { name: 'Sign up', pressed: true })).toBeInTheDocument();
    expect(document.title).toBe('Sign up – Flowboard');
  });

  it('sends a signed-out visitor with a board link to the sign-in form, not the landing page', async () => {
    await renderAt('/boards/11111111-1111-4111-8111-111111111111');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Plan your team/ })).not.toBeInTheDocument();
  });

  it('sends unknown URLs to "/"', async () => {
    await renderAt('/nope');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });

  it('turns away someone who is signed in but not on the team', async () => {
    signedIn('outsider@example.com');
    window.history.replaceState(null, '', '/');
    renderInRoot(<App />);
    expect(await screen.findByText('Not on the team yet')).toBeInTheDocument();
    expect(screen.getByText(/outsider@example.com/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));
    expect(fake.supabase.auth.signOut).toHaveBeenCalled();
  });

  it('shows the boards list to a team member, and redirects /signin to it', async () => {
    seed('team_members', [{ email: 'me@example.com', display_name: null }]);
    seed('boards', [{ id: 'b1', name: 'Roadmap', created_at: '2026-01-01T00:00:00Z' }]);
    signedIn();
    window.history.replaceState(null, '', '/signin');
    renderInRoot(<App />);
    expect(await screen.findByRole('link', { name: /Roadmap/ })).toHaveAttribute('href', '/boards/b1');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });

  it('opens the sign-in form when the session ends', async () => {
    seed('team_members', [{ email: 'me@example.com', display_name: null }]);
    signedIn();
    let listener: (e: string, s: unknown) => void = () => {};
    fake.supabase.auth.onAuthStateChange.mockImplementation(((cb: typeof listener) => {
      listener = cb;
      return { data: { subscription: { unsubscribe() {} } } };
    }) as never);
    window.history.replaceState(null, '', '/');
    renderInRoot(<App />);
    await screen.findByRole('heading', { name: 'My Boards' });
    act(() => listener('SIGNED_OUT', null));
    expect(await screen.findByRole('heading', { level: 1, name: /Plan your team/ })).toBeInTheDocument();
  });
});
