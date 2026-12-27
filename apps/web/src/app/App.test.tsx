import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionEnded, sessionStarted } from '../auth/session';
import { makeStore } from './store';
import { apiError, fakeFetch, GALAXY_ID, profile, session } from './test-fetch';
import { renderApp } from './test-render';

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

function signedOut() {
  const store = makeStore();
  store.dispatch(sessionEnded('none'));
  return store;
}

/** Makes `matchMedia` report a window narrower than 1280 pixels (or not). */
function screenWidth(small: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: small,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe('App routes', () => {
  // jsdom's window is 1024 pixels wide; most tests are about a desktop screen.
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it('waits while the session is restored', () => {
    fakeFetch({});
    renderApp('/');
    expect(screen.getByRole('status').textContent).toContain('Signing in…');
  });

  it('sends a signed-out player from / to sign-in', async () => {
    fakeFetch({});
    renderApp('/', signedOut());
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(document.title).toBe('Sign in · Astral Reach');
  });

  it('sends a signed-in player from / to my galaxies, listing their Commanders', async () => {
    const api = fakeFetch({ 'GET /api/me': () => Response.json(profile()) });
    renderApp('/', signedIn());
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
    const table = await screen.findByRole('table', { name: 'Your Commanders, one per galaxy' });
    const link = within(table).getByRole('link', { name: GALAXY_ID });
    expect(link.getAttribute('href')).toBe(`/galaxy/${GALAXY_ID}`);
    expect(within(table).getByText('commander-a')).toBeDefined();
    expect(api.to('GET', '/api/me')[0]?.headers.get('authorization')).toBe('Bearer token-1');
    expect(document.title).toBe('My galaxies · Astral Reach');
    expect(screen.getByRole('link', { name: 'My galaxies' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('says so when the account has no Commanders', async () => {
    fakeFetch({ 'GET /api/me': () => Response.json(profile({ commanders: [] })) });
    renderApp('/galaxies', signedIn());
    expect(await screen.findByText('You have no Commanders yet.')).toBeDefined();
  });

  it('shows an error with its request ID when the profile fails', async () => {
    fakeFetch({ 'GET /api/me': () => apiError(500, 'INTERNAL') });
    renderApp('/galaxies', signedIn());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('INTERNAL happened.');
    expect(alert.textContent).toContain('6b1f7a52');
  });

  it('sends a signed-out player from a signed-in page to sign-in', async () => {
    fakeFetch({});
    renderApp(`/galaxy/${GALAXY_ID}`, signedOut());
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  });

  it('keeps a signed-in player off sign-in and sign-up', async () => {
    fakeFetch({ 'GET /api/me': () => Response.json(profile()) });
    renderApp('/sign-up', signedIn());
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
  });

  it('goes to sign-in when the session ends, saying why', async () => {
    fakeFetch({
      'GET /api/me': () => apiError(401, 'UNAUTHENTICATED'),
      'POST /api/auth/refresh': () => apiError(401, 'UNAUTHENTICATED', { reason: 'EXPIRED' }),
    });
    renderApp('/galaxies', signedIn());
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(screen.getByText('Your session ended. Sign in again.')).toBeDefined();
  });

  it('shows a not-found page for unknown paths', () => {
    fakeFetch({});
    renderApp('/nowhere', signedOut());
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeDefined();
    expect(document.title).toBe('Page not found · Astral Reach');
  });

  it('shows the small-screen notice below 1280 pixels, until the player continues', async () => {
    screenWidth(true);
    fakeFetch({});
    renderApp('/sign-in', signedOut());
    expect(screen.getByRole('heading', { name: 'Built for larger screens' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continue anyway' }));
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(window.sessionStorage.getItem('astral-reach:small-screen-continue')).toBe('yes');
  });

  it('remembers "continue anyway" for the tab', () => {
    screenWidth(true);
    window.sessionStorage.setItem('astral-reach:small-screen-continue', 'yes');
    fakeFetch({});
    renderApp('/sign-in', signedOut());
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
  });

  it('shows no notice on a wide screen', () => {
    screenWidth(false);
    fakeFetch({});
    renderApp('/sign-in', signedOut());
    expect(screen.queryByRole('heading', { name: 'Built for larger screens' })).toBeNull();
  });

  it('shows the token reference page in dev builds', async () => {
    fakeFetch({});
    renderApp('/dev/tokens');
    expect(await screen.findByRole('heading', { name: 'Design tokens' })).toBeDefined();
    expect(screen.getAllByText(/^Pass \(/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Fail \(/)).toBeNull();
  });

  it('shows every component in the gallery in dev builds', async () => {
    fakeFetch({});
    renderApp('/dev/gallery');
    expect(await screen.findByRole('heading', { name: 'Component gallery' })).toBeDefined();
    const sections = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    for (const name of [
      'Button',
      'Fields',
      'Panel',
      'Tabs',
      'Confirm dialog',
      'Notice and Toast',
      'Table',
      'Game display widgets',
      'Loading, Empty and Error states',
    ]) {
      expect(sections).toContain(name);
    }
    expect(screen.getByRole('button', { name: 'Launching…' }).getAttribute('aria-busy')).toBe(
      'true',
    );
    await act(async () => undefined);
  });
});
