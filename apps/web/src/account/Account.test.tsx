import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionEnded, sessionStarted } from '../auth/session';
import { getSoundSettings } from '../sound';
import { reloadSoundSettings } from '../sound/settings';
import { browser, DELETE_PHRASE } from './AccountPage';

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

const ok =
  (body: unknown, status = 200) =>
  () =>
    Response.json(body, { status });

describe('account screens', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the profile and sign-in methods', async () => {
    fakeFetch({ 'GET /api/me': ok(profile()) });
    renderApp('/account', signedIn());
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeDefined();
    expect(screen.getByText(/vale@example.com/).textContent).toContain('(verified)');
    const methods = screen.getByRole('region', { name: 'Sign-in methods' });
    expect(within(methods).getByText('Email and password')).toBeDefined();
    expect(screen.queryByText('Verify your email address.')).toBeNull();
  });

  it('renames through the shared filter, then saves', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'PATCH /api/me': ok(profile({ displayName: 'Commander Ash' })),
    });
    renderApp('/account', signedIn());
    const field = await screen.findByLabelText('Display name', { exact: false });
    await userEvent.clear(field);
    await userEvent.type(field, 'Ab');
    expect(screen.getByText('Use at least 3 characters.')).toBeDefined();
    await userEvent.type(field, 'c Ash');
    await userEvent.click(screen.getByRole('button', { name: 'Save display name' }));
    expect(await screen.findByText('Display name saved.')).toBeDefined();
    expect(await api.to('PATCH', '/api/me')[0]?.json()).toEqual({ displayName: 'Abc Ash' });
  });

  it('asks an unverified player to verify, on every signed-in page, and resends', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile({ emailVerified: false })),
      'POST /api/auth/resend-verification': ok({ emailVerified: false }, 202),
    });
    renderApp('/galaxies', signedIn());
    expect(await screen.findByText('Verify your email address.')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Send a new link' }));
    expect(await screen.findByText('We sent a new link to vale@example.com.')).toBeDefined();
    expect(api.to('POST', '/api/auth/resend-verification')).toHaveLength(1);
  });

  it('sends a reset link for a forgotten password', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'POST /api/auth/request-reset': ok({ next: 'check-email' }, 202),
    });
    renderApp('/account', signedIn());
    await userEvent.click(
      await screen.findByRole('button', { name: 'Forgot it? Email me a link' }),
    );
    expect(
      await screen.findByText('We sent a link to vale@example.com to set a new password.'),
    ).toBeDefined();
    expect(await api.to('POST', '/api/auth/request-reset')[0]?.json()).toEqual({
      email: 'vale@example.com',
    });
  });

  it('signs out from the account menu', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'POST /api/auth/sign-out': () => new Response(null, { status: 204 }),
    });
    const { store } = renderApp('/galaxies', signedIn());
    await screen.findByRole('heading', { name: 'My galaxies' });
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    const menu = screen.getByRole('dialog', { name: 'Account menu' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(screen.getByText('You signed out.')).toBeDefined();
    expect(store.getState().session.accessToken).toBeNull();
    expect(api.to('POST', '/api/auth/sign-out')).toHaveLength(1);
    // The signed-out player's data is forgotten; only the sign-in page's provider list is asked for.
    const queries = Object.keys(store.getState().api.queries);
    expect(queries.filter((key) => !key.startsWith('providers('))).toEqual([]);
  });

  it('mutes and unmutes sound from the account menu, and the Account page agrees (AR-0396)', async () => {
    localStorage.clear();
    reloadSoundSettings();
    fakeFetch({ 'GET /api/me': ok(profile()) });
    renderApp('/account', signedIn());
    await screen.findByRole('heading', { name: 'Account' });
    const enabled = () =>
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'Sound effects' }).checked;
    expect(enabled()).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    const menu = screen.getByRole('dialog', { name: 'Account menu' });
    const toggle = within(menu).getByRole('button', { name: /^Sound on/ });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(toggle);
    expect(
      within(menu)
        .getByRole('button', { name: /^Sound off/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(getSoundSettings().enabled).toBe(false);
    expect(enabled()).toBe(false);
    await userEvent.click(within(menu).getByRole('button', { name: /^Sound off/ }));
    expect(getSoundSettings().enabled).toBe(true);
  });

  it('resets the password from the link while signed in, then signs out', async () => {
    fakeFetch({
      'GET /api/me': ok(profile()),
      'POST /api/auth/reset-password': ok({ next: 'sign-in' }),
    });
    const { store } = renderApp('/reset-password?token=t-2', signedIn());
    await userEvent.type(
      await screen.findByLabelText('New password', { exact: false }),
      'orbital-lantern-quarry-91',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Set the password' }));
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeDefined();
    expect(store.getState().session.status).toBe('signed-out');
  });

  it('signs out everywhere after confirming', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'POST /api/auth/sign-out-all': ok({ revoked: 3 }),
      'POST /api/auth/sign-out': () => new Response(null, { status: 204 }),
    });
    renderApp('/account', signedIn());
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out everywhere…' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Sign out everywhere?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out everywhere' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(api.to('POST', '/api/auth/sign-out-all')).toHaveLength(1);
    expect(api.to('POST', '/api/auth/sign-out')).toHaveLength(1);
  });

  it('deletes only with the password and the typed phrase', async () => {
    let attempts = 0;
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'POST /api/me/delete': () =>
        ++attempts === 1
          ? apiError(403, 'NOT_ALLOWED', { reason: 'WRONG_PASSWORD' })
          : Response.json({
              accountId: profile().accountId,
              status: 'deleted',
              final: true,
              ownerlessCommanders: 1,
            }),
    });
    renderApp('/account', signedIn());
    expect(await screen.findByText(/Your Commanders stay in their galaxies/)).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account…' }));
    const go = screen.getByRole('button', { name: 'Delete my account for good' });
    expect((go as HTMLButtonElement).disabled).toBe(true);
    const deletion = screen.getByRole('region', { name: 'Delete account' });
    await userEvent.type(
      within(deletion).getByLabelText('Password', { exact: false }),
      'wrong one',
    );
    expect((go as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(screen.getByLabelText(/to confirm/), DELETE_PHRASE);
    expect((go as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(go);
    expect(await screen.findByText('That password is wrong.')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account for good' }));
    expect(await screen.findByText('Your account was deleted.')).toBeDefined();
    expect(await api.to('POST', '/api/me/delete')[0]?.json()).toEqual({ password: 'wrong one' });
  });

  it('verifies the email from the link, signed out', async () => {
    const api = fakeFetch({ 'POST /api/auth/verify-email': ok({ emailVerified: true }) });
    renderApp('/verify-email?token=abc_DEF-123', signedOut());
    expect(await screen.findByText('Your email address is verified.')).toBeDefined();
    expect(api.to('POST', '/api/auth/verify-email')).toHaveLength(1);
    expect(await api.to('POST', '/api/auth/verify-email')[0]?.json()).toEqual({
      token: 'abc_DEF-123',
    });
  });

  it('says when a verification link has expired', async () => {
    fakeFetch({
      'POST /api/auth/verify-email': () => apiError(400, 'VALIDATION', { reason: 'TOKEN_EXPIRED' }),
    });
    renderApp('/verify-email?token=old', signedOut());
    expect(await screen.findByText(/This link has expired/)).toBeDefined();
  });

  it('asks for a reset link without saying whether the account exists', async () => {
    fakeFetch({ 'POST /api/auth/request-reset': ok({ next: 'check-email' }, 202) });
    renderApp('/reset-password', signedOut());
    await userEvent.type(await screen.findByLabelText('Email', { exact: false }), 'x@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText(/If an account uses x@example.com/)).toBeDefined();
  });

  it('sets a new password from the link, checking the rules as typed', async () => {
    const api = fakeFetch({ 'POST /api/auth/reset-password': ok({ next: 'sign-in' }) });
    renderApp('/reset-password?token=t-1', signedOut());
    const field = await screen.findByLabelText('New password', { exact: false });
    await userEvent.type(field, 'short');
    expect(screen.getByText('Use at least 12 characters.')).toBeDefined();
    await userEvent.type(field, '-and-now-long-enough');
    await userEvent.click(screen.getByRole('button', { name: 'Set the password' }));
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeDefined();
    expect(await api.to('POST', '/api/auth/reset-password')[0]?.json()).toEqual({
      token: 't-1',
      password: 'short-and-now-long-enough',
    });
  });

  it('offers a new link when the reset link is no longer valid', async () => {
    fakeFetch({
      'POST /api/auth/reset-password': () =>
        apiError(400, 'VALIDATION', { reason: 'TOKEN_INVALID' }),
    });
    renderApp('/reset-password?token=used', signedOut());
    await userEvent.type(
      await screen.findByLabelText('New password', { exact: false }),
      'orbital-lantern-quarry-91',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Set the password' }));
    expect(await screen.findByText('This link is no longer valid.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Send a new link' })).toBeDefined();
  });
});

describe('sign-in methods (AR-0033)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const methodsPanel = async () => {
    await screen.findByRole('heading', { name: 'Account' });
    return screen.getByRole('region', { name: 'Sign-in methods' });
  };

  it('links a provider that is set up and not linked yet, by leaving for its page', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => undefined);
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'GET /api/auth/providers': ok({ google: false, discord: true }),
      'POST /api/me/sign-in-methods/discord/link': ok({
        url: 'https://discord.com/oauth2/authorize?state=s',
      }),
    });
    renderApp('/account', signedIn());
    const panel = await methodsPanel();
    expect(within(panel).queryByRole('button', { name: 'Link Google' })).toBeNull();
    await userEvent.click(await within(panel).findByRole('button', { name: 'Link Discord' }));
    expect(api.to('POST', '/api/me/sign-in-methods/discord/link')).toHaveLength(1);
    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://discord.com/oauth2/authorize?state=s'),
    );
  });

  it('removes a method after asking, but never the only one', async () => {
    let methods = ['password', 'discord'];
    const api = fakeFetch({
      'GET /api/me': () => Response.json(profile({ signInMethods: methods })),
      'DELETE /api/me/sign-in-methods/discord': () => {
        methods = ['password'];
        return Response.json(profile({ signInMethods: methods }));
      },
    });
    renderApp('/account', signedIn());
    const panel = await methodsPanel();
    await userEvent.click(within(panel).getByRole('button', { name: 'Remove Discord' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('Discord removed.')).toBeDefined();
    expect(api.to('DELETE', '/api/me/sign-in-methods/discord')).toHaveLength(1);
    const only = within(await methodsPanel()).getByRole('button', {
      name: 'Remove Email and password',
    });
    await vi.waitFor(() => expect((only as HTMLButtonElement).disabled).toBe(true));
  });

  it('adds a password to an account that signs in with a provider only', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile({ signInMethods: ['discord'] })),
      'PUT /api/me/password': ok(session('token-2')),
    });
    renderApp('/account', signedIn());
    const panel = await methodsPanel();
    expect(within(panel).queryByLabelText('Current password')).toBeNull();
    await userEvent.type(
      within(panel).getByLabelText('Password', { exact: false }),
      'a whole new passphrase',
    );
    await userEvent.click(within(panel).getByRole('button', { name: 'Add password' }));
    expect(await screen.findByText(/Password added/)).toBeDefined();
    expect(await api.to('PUT', '/api/me/password')[0]?.json()).toEqual({
      newPassword: 'a whole new passphrase',
    });
  });

  it('changes the password with the current one, and says when that is wrong', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile()),
      'PUT /api/me/password': () => apiError(403, 'NOT_ALLOWED', { reason: 'WRONG_PASSWORD' }),
    });
    renderApp('/account', signedIn());
    const panel = await methodsPanel();
    await userEvent.click(within(panel).getByRole('button', { name: 'Change password' }));
    expect(within(panel).getByText('Enter your current password.')).toBeDefined();
    expect(api.to('PUT', '/api/me/password')).toHaveLength(0);
    await userEvent.type(within(panel).getByLabelText('Current password'), 'not it');
    await userEvent.type(
      within(panel).getByLabelText('New password', { exact: false }),
      'a whole new passphrase',
    );
    await userEvent.click(within(panel).getByRole('button', { name: 'Change password' }));
    expect(await within(panel).findByText('That password is wrong.')).toBeDefined();
    expect(await api.to('PUT', '/api/me/password')[0]?.json()).toEqual({
      currentPassword: 'not it',
      newPassword: 'a whole new passphrase',
    });
  });

  it.each([
    ['linked', 'Discord is linked. You can sign in with it now.'],
    ['identity-taken', 'That Discord account is already linked to another Astral Reach account.'],
    ['cancelled', 'Linking was cancelled.'],
    ['busy', 'Discord is busy right now. Wait a minute, then try again.'],
  ])('says how linking came out: %s', async (result, text) => {
    fakeFetch({ 'GET /api/me': ok(profile()) });
    renderApp(`/account?link=${result}&provider=discord`, signedIn());
    expect(within(await methodsPanel()).getByText(text)).toBeDefined();
  });

  it('ignores a link result it does not know', async () => {
    fakeFetch({ 'GET /api/me': ok(profile()) });
    renderApp('/account?link=<script>&provider=discord', signedIn());
    const panel = await methodsPanel();
    expect(within(panel).queryByRole('status')).toBeNull();
  });
});

describe('deleting after re-authenticating (AR-0402)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const deletion = async () => {
    await screen.findByRole('heading', { name: 'Account' });
    return screen.getByRole('region', { name: 'Delete account' });
  };

  it('offers a Discord-only account to confirm with Discord, by leaving for its page', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => undefined);
    const api = fakeFetch({
      'GET /api/me': ok(profile({ signInMethods: ['discord'] })),
      'GET /api/auth/providers': ok({ google: true, discord: true }),
      'POST /api/me/reauth/discord': ok({ url: 'https://discord.com/oauth2/authorize?state=r' }),
    });
    renderApp('/account', signedIn());
    const panel = await deletion();
    await userEvent.click(within(panel).getByRole('button', { name: 'Delete my account…' }));
    expect(within(panel).queryByLabelText('Password', { exact: false })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Confirm with Google' })).toBeNull();
    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Confirm with Discord' }),
    );
    expect(api.to('POST', '/api/me/reauth/discord')).toHaveLength(1);
    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://discord.com/oauth2/authorize?state=r'),
    );
  });

  it('finishes without a password after coming back confirmed', async () => {
    const api = fakeFetch({
      'GET /api/me': ok(profile({ signInMethods: ['discord'] })),
      'POST /api/me/delete': ok({
        accountId: profile().accountId,
        status: 'deleted',
        final: true,
        ownerlessCommanders: 0,
      }),
    });
    renderApp('/account?reauth=confirmed&provider=discord', signedIn());
    const panel = await deletion();
    expect(within(panel).getByText(/Confirmed with Discord/)).toBeDefined();
    const go = within(panel).getByRole('button', { name: 'Delete my account for good' });
    expect((go as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(within(panel).getByLabelText(/to confirm/), DELETE_PHRASE);
    await userEvent.click(go);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(await api.to('POST', '/api/me/delete')[0]?.json()).toEqual({});
  });

  it('says when the confirmation has expired, and offers to confirm again', async () => {
    fakeFetch({
      'GET /api/me': ok(profile({ signInMethods: ['discord'] })),
      'GET /api/auth/providers': ok({ google: false, discord: true }),
      'POST /api/me/delete': () => apiError(403, 'NOT_ALLOWED', { reason: 'REAUTH_REQUIRED' }),
    });
    renderApp('/account?reauth=confirmed&provider=discord', signedIn());
    const panel = await deletion();
    await userEvent.type(within(panel).getByLabelText(/to confirm/), DELETE_PHRASE);
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Delete my account for good' }),
    );
    expect(
      await within(panel).findByText('The confirmation has expired. Confirm again.'),
    ).toBeDefined();
    expect(within(panel).queryByText(/Confirmed with Discord/)).toBeNull();
    expect(within(panel).getByRole('button', { name: 'Confirm with Discord' })).toBeDefined();
  });

  it('says when another Discord account came back, and keeps the form waiting', async () => {
    fakeFetch({ 'GET /api/me': ok(profile({ signInMethods: ['discord'] })) });
    renderApp('/account?reauth=wrong-identity&provider=discord', signedIn());
    const panel = await deletion();
    expect(within(panel).getByText(/wasn't the Discord account linked to this one/)).toBeDefined();
    const go = within(panel).getByRole('button', { name: 'Delete my account for good' });
    await userEvent.type(within(panel).getByLabelText(/to confirm/), DELETE_PHRASE);
    expect((go as HTMLButtonElement).disabled).toBe(true);
  });
});
