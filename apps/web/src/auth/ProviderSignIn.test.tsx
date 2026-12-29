import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionEnded } from './session';
import { REFUSED_MESSAGE, SIGN_UP_REFUSED_KEY } from './SignUpPage';

function signedOut() {
  const store = makeStore();
  store.dispatch(sessionEnded('none'));
  return store;
}

const PENDING = {
  provider: 'google',
  email: 'ada@gmail.com',
  emailVerified: true,
  displayName: 'Ada Vale',
  returnTo: '/account',
};

function routes(extra: Parameters<typeof fakeFetch>[0] = {}) {
  return fakeFetch({
    'GET /api/auth/providers': () => Response.json({ google: true, discord: true }),
    'GET /api/auth/terms': () => Response.json({ version: 'test-1' }),
    'GET /api/auth/social/pending': () => Response.json(PENDING),
    'POST /api/auth/social/complete': () => Response.json(session('token-new')),
    'GET /api/me': () => Response.json(profile()),
    ...extra,
  });
}

async function fillAge(year = '1990') {
  await userEvent.type(screen.getByLabelText('Day'), '2');
  await userEvent.selectOptions(screen.getByLabelText('Month'), 'April');
  await userEvent.type(screen.getByLabelText('Year'), year);
  await userEvent.click(screen.getByLabelText(/I accept the Terms of Service/));
}

describe('provider sign-in', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('offers "Continue with Google" and "Continue with Discord" as links to the API', async () => {
    routes();
    renderApp('/sign-in', signedOut());
    const link = await screen.findByRole('link', { name: 'Continue with Google' });
    expect(link.getAttribute('href')).toBe('/api/auth/google/start?return=%2Fgalaxies');
    const discord = screen.getByRole('link', { name: 'Continue with Discord' });
    expect(discord.getAttribute('href')).toBe('/api/auth/discord/start?return=%2Fgalaxies');
  });

  it('shows no provider buttons when the API has none set up', async () => {
    routes({ 'GET /api/auth/providers': () => Response.json({ google: false, discord: false }) });
    renderApp('/sign-up', signedOut());
    expect(await screen.findByRole('heading', { name: 'Create an account' })).toBeDefined();
    await screen.findByLabelText('Year');
    expect(screen.queryByRole('link', { name: /Continue with/ })).toBeNull();
  });

  it.each([
    ['cancelled', 'Sign-in was cancelled.'],
    ['failed', "That sign-in didn't work. Try again."],
    ['email-in-use', /An account already uses that email address/],
    ['account-unavailable', 'This account can no longer sign in.'],
    ['not-configured', "That sign-in method isn't available right now."],
    ['busy', 'That sign-in service is busy right now. Wait a minute, then try again.'],
  ])('says what happened when a provider sign-in comes back with error=%s', async (code, text) => {
    routes();
    renderApp(`/sign-in?error=${code}`, signedOut());
    expect(await screen.findByText(text)).toBeDefined();
  });

  it('ignores an unknown error code', async () => {
    routes();
    renderApp('/sign-in?error=<script>', signedOut());
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('finishes a new Google sign-up through the age gate and Terms, then goes where it was headed', async () => {
    const api = routes();
    renderApp('/sign-up/continue', signedOut());
    expect(await screen.findByText(/You signed in with Google as ada@gmail.com/)).toBeDefined();
    const name = screen.getByLabelText('Display name', { exact: false }) as HTMLInputElement;
    expect(name.value).toBe('Ada Vale');
    await userEvent.clear(name);
    await userEvent.type(name, 'Commander Ada');
    await fillAge();
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeDefined();
    const [sent] = api.to('POST', '/api/auth/social/complete');
    expect(await sent?.json()).toEqual({
      displayName: 'Commander Ada',
      dateOfBirth: '1990-04-02',
      termsVersion: 'test-1',
      acceptTerms: true,
    });
    expect(sent?.headers.get('X-Requested-With')).toBe('astral-reach');
  });

  it('checks the form before sending it', async () => {
    const api = routes();
    renderApp('/sign-up/continue', signedOut());
    await screen.findByText(/You signed in with Google/);
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter your date of birth.')).toBeDefined();
    expect(screen.getByText('Accept the Terms of Service to continue.')).toBeDefined();
    expect(api.to('POST', '/api/auth/social/complete')).toHaveLength(0);
  });

  it('refuses neutrally after the age gate refuses, and keeps refusing in this browser', async () => {
    routes({
      'POST /api/auth/social/complete': () => apiError(403, 'NOT_ALLOWED', { reason: 'AGE_GATE' }),
    });
    renderApp('/sign-up/continue', signedOut());
    await screen.findByText(/You signed in with Google/);
    await fillAge('2020');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(REFUSED_MESSAGE)).toBeDefined();
    expect(window.localStorage.getItem(SIGN_UP_REFUSED_KEY)).toBe('yes');
  });

  it('says to start again when no sign-up is waiting, or it expired while filling the form', async () => {
    routes({
      'GET /api/auth/social/pending': () =>
        apiError(404, 'NOT_FOUND', { reason: 'NO_PENDING_SIGN_UP' }),
    });
    renderApp('/sign-up/continue', signedOut());
    expect(
      await screen.findByText('This sign-up has expired or was already finished.'),
    ).toBeDefined();
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toBeDefined();
  });

  it('says to start again when the sign-up expires before it is sent', async () => {
    routes({
      'POST /api/auth/social/complete': () =>
        apiError(404, 'NOT_FOUND', { reason: 'NO_PENDING_SIGN_UP' }),
    });
    renderApp('/sign-up/continue', signedOut());
    await screen.findByText(/You signed in with Google/);
    await fillAge();
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('This sign-up has expired or was already finished.'),
    ).toBeDefined();
  });
});
