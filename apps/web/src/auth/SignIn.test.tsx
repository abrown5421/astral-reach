import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionEnded, sessionStarted } from './session';

function signedOut() {
  const store = makeStore();
  store.dispatch(sessionEnded('none'));
  return store;
}

async function fill(label: string, text: string) {
  await userEvent.type(screen.getByLabelText(label, { exact: false }), text);
}

describe('sign-in', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('checks the fields before sending anything', async () => {
    const api = fakeFetch({});
    renderApp('/sign-in', signedOut());
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter a valid email address.')).toBeDefined();
    expect(screen.getByText('Enter your password.')).toBeDefined();
    // Only the provider list is asked for; no sign-in is sent.
    expect(api.to('POST', '/api/auth/sign-in')).toHaveLength(0);
  });

  it('shows the one neutral refusal and never refreshes on a 401', async () => {
    const api = fakeFetch({
      'POST /api/auth/sign-in': () =>
        Response.json(
          {
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Wrong email or password.',
              requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
            },
          },
          { status: 401 },
        ),
    });
    renderApp('/sign-in', signedOut());
    await fill('Email', 'vale@example.com');
    await fill('Password', 'not the password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Wrong email or password.')).toBeDefined();
    expect(api.to('POST', '/api/auth/refresh')).toHaveLength(0);
  });

  it('signs in and returns to the page that asked for it', async () => {
    const api = fakeFetch({
      'POST /api/auth/sign-in': () => Response.json(session('token-2')),
      'GET /api/me': () => Response.json(profile()),
    });
    const { store } = renderApp(`/galaxy/${GALAXY_ID}`, signedOut());
    await screen.findByRole('heading', { name: 'Sign in' });
    await fill('Email', ' Vale@example.com ');
    await fill('Password', 'orbital-lantern-quarry-91');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: `Galaxy ${GALAXY_ID}` })).toBeDefined();
    expect(store.getState().session.accessToken).toBe('token-2');
    const body = (await api.to('POST', '/api/auth/sign-in')[0]?.json()) as Record<string, string>;
    expect(body).toEqual({ email: 'Vale@example.com', password: 'orbital-lantern-quarry-91' });
  });

  it('asks a player to accept changed Terms before anything else', async () => {
    const api = fakeFetch({
      'GET /api/auth/terms': () => Response.json({ version: '2027-01' }),
      'POST /api/auth/terms': () => Response.json(session('token-3')),
      'GET /api/me': () => Response.json(profile()),
    });
    const store = makeStore();
    store.dispatch(sessionStarted({ ...session('token-1'), mustAcceptTerms: true }));
    renderApp('/galaxies', store);
    expect(
      await screen.findByRole('heading', { name: 'The Terms of Service have changed' }),
    ).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Accept the Terms of Service to continue.')).toBeDefined();
    await userEvent.click(
      screen.getByLabelText(/I accept the Terms of Service \(version 2027-01\)/),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
    expect(await api.to('POST', '/api/auth/terms')[0]?.json()).toEqual({
      termsVersion: '2027-01',
      acceptTerms: true,
    });
  });
});
