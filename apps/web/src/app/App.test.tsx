import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionEnded, sessionStarted } from '../auth/session';
import { makeStore } from './store';
import { apiError, fakeFetch, GALAXY_ID, myGalaxies, profile, session } from './test-fetch';
import { renderApp } from './test-render';
import { screenWidth } from './test-screen';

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

  it('sends a signed-in player from / to my galaxies, listing their galaxies', async () => {
    const api = fakeFetch({
      'GET /api/me': () => Response.json(profile()),
      'GET /api/galaxies': () => Response.json(myGalaxies()),
    });
    renderApp('/', signedIn());
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
    const table = await screen.findByRole('table', {
      name: 'Your galaxies, one Commander in each',
    });
    const link = within(table).getByRole('link', { name: 'The Veil of Orrin' });
    expect(link.getAttribute('href')).toBe(`/galaxy/${GALAXY_ID}`);
    expect(within(table).getByText('Enrolling')).toBeDefined();
    expect(api.to('GET', '/api/galaxies')[0]?.headers.get('authorization')).toBe('Bearer token-1');
    expect(document.title).toBe('My galaxies · Astral Reach');
  });

  it('frames signed-in pages with the slim bar: brand home and the account menu, no row of links', async () => {
    fakeFetch({ 'GET /api/me': () => Response.json(profile()) });
    renderApp('/account', signedIn());
    const bar = await screen.findByRole('banner');
    const brand = within(bar).getByRole('link', { name: 'Astral Reach' });
    expect(brand.getAttribute('href')).toBe('/galaxies');
    // The emblem is decoration beside the written name.
    expect(brand.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(within(bar).getAllByRole('link')).toHaveLength(1);
    expect(within(bar).queryByRole('navigation')).toBeNull();
    const trigger = within(bar).getByRole('button', { name: 'Account menu' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    // The initials of "Commander Vale".
    await waitFor(() => expect(trigger.textContent).toBe('CV'));
  });

  it('opens the account menu: the name, the links, and a red Sign out; closes and gives focus back', async () => {
    fakeFetch({ 'GET /api/me': () => Response.json(profile()) });
    renderApp('/account', signedIn());
    const trigger = await screen.findByRole('button', { name: 'Account menu' });
    await userEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('dialog', { name: 'Account menu' });
    expect(within(menu).getByText('Commander Vale')).toBeDefined();
    const links = within(menu).getByRole('navigation', { name: 'Account' });
    expect(within(links).getByRole('link', { name: 'Account' }).getAttribute('aria-current')).toBe(
      'page',
    );
    const signOut = within(menu).getByRole('button', { name: 'Sign out' });
    expect(signOut.className).toMatch(/danger/);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await userEvent.click(trigger);
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Account menu' })).getByRole('link', {
        name: 'My galaxies',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a Sign in button instead of the menu to signed-out players', async () => {
    fakeFetch({});
    renderApp('/reset-password', signedOut());
    const bar = await screen.findByRole('banner');
    expect(within(bar).getByRole('link', { name: 'Astral Reach' })).toBeDefined();
    expect(within(bar).queryByRole('navigation')).toBeNull();
    expect(within(bar).queryByRole('button', { name: 'Account menu' })).toBeNull();
    await userEvent.click(within(bar).getByRole('link', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  });

  it('shows sign-in on the split layout: the brand, the tagline and the form side by side', async () => {
    fakeFetch({});
    const { container } = renderApp('/sign-in', signedOut());
    const main = await screen.findByRole('main');
    expect(within(main).getByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(within(main).getByText('Commander authentication')).toBeDefined();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.getByText('Astral Reach', { selector: 'p' })).toBeDefined();
    const tagline = screen.getByText(
      (_, el) => el?.tagName === 'P' && /^Explore/.test(el.textContent ?? ''),
    );
    // The separators are hidden from screen readers; commas (visually hidden) stand in for them.
    expect(tagline.textContent).toBe('Explore,•Expand,•Endure');
    expect(tagline.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
    expect(container.querySelector('[aria-hidden="true"] svg circle')).not.toBeNull();
  });

  it('shows sign-up on the split layout too', async () => {
    fakeFetch({ 'GET /api/auth/terms': () => Response.json({ version: 'test-1' }) });
    renderApp('/sign-up', signedOut());
    const main = await screen.findByRole('main');
    expect(await within(main).findByRole('heading', { name: 'Create an account' })).toBeDefined();
    expect(within(main).getByText('Enlistment')).toBeDefined();
  });

  it('says so when the account has no Commanders', async () => {
    fakeFetch({
      'GET /api/me': () => Response.json(profile({ commanders: [] })),
      'GET /api/galaxies': () => Response.json(myGalaxies([])),
    });
    renderApp('/galaxies', signedIn());
    expect(await screen.findByText('You have no Commanders yet.')).toBeDefined();
  });

  it('shows an error with its request ID when the galaxies fail to load', async () => {
    fakeFetch({
      'GET /api/me': () => Response.json(profile()),
      'GET /api/galaxies': () => apiError(500, 'INTERNAL'),
    });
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
    // A large page (every swatch and pair): allow for a slow, loaded test machine.
    expect(
      await screen.findByRole('heading', { name: 'Design tokens' }, { timeout: 5000 }),
    ).toBeDefined();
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
      'Icons',
      'A.R.I. dispatch',
      'Tabs',
      'Account menu',
      'Insignia',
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
