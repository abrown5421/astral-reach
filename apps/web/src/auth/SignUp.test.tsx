import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionEnded } from './session';
import { dateOfBirth } from './DateOfBirthFields';
import { REFUSED_MESSAGE, SIGN_UP_REFUSED_KEY } from './SignUpPage';

const PASSWORD = 'orbital-lantern-quarry-91';

function signedOut() {
  const store = makeStore();
  store.dispatch(sessionEnded('none'));
  return store;
}

function routes(extra: Parameters<typeof fakeFetch>[0] = {}) {
  return fakeFetch({
    'GET /api/auth/terms': () => Response.json({ version: 'test-1' }),
    'POST /api/auth/sign-up': () => Response.json({ next: 'sign-in' }, { status: 202 }),
    'POST /api/auth/sign-in': () => Response.json(session('token-new')),
    'GET /api/me': () => Response.json(profile()),
    ...extra,
  });
}

async function fillForm(overrides: { password?: string; name?: string } = {}) {
  await screen.findByRole('heading', { name: 'Create an account' });
  await userEvent.type(screen.getByLabelText('Email', { exact: false }), 'vale@example.com');
  await userEvent.type(
    screen.getByLabelText('Display name', { exact: false }),
    overrides.name ?? 'Commander Vale',
  );
  await userEvent.type(
    screen.getByLabelText('Password', { exact: false }),
    overrides.password ?? PASSWORD,
  );
  await userEvent.type(screen.getByLabelText('Day'), '2');
  await userEvent.selectOptions(screen.getByLabelText('Month'), 'April');
  await userEvent.type(screen.getByLabelText('Year'), '1990');
  await userEvent.click(screen.getByLabelText(/I accept the Terms of Service/));
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create account' }));

describe('sign-up', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('shows the password rules up front and checks them as typed', async () => {
    routes();
    renderApp('/sign-up', signedOut());
    expect(await screen.findByText(/At least 12 characters/)).toBeDefined();
    await userEvent.type(screen.getByLabelText('Password', { exact: false }), 'short');
    expect(screen.getByText('Use at least 12 characters.')).toBeDefined();
    await userEvent.type(screen.getByLabelText('Display name', { exact: false }), 'Ab');
    expect(screen.getByText('Use at least 3 characters.')).toBeDefined();
  });

  it("won't send a password built from the email address", async () => {
    const api = routes();
    renderApp('/sign-up', signedOut());
    await fillForm({ password: 'vale-orbit-lantern-77' });
    await submit();
    expect(screen.getAllByText("Don't build the password from your email address.").length).toBe(1);
    expect(api.to('POST', '/api/auth/sign-up')).toHaveLength(0);
  });

  it('keeps the age step neutral', async () => {
    routes();
    renderApp('/sign-up', signedOut());
    await screen.findByRole('heading', { name: 'Create an account' });
    const text = document.body.textContent ?? '';
    expect(text).toContain('Date of birth');
    expect(text).not.toMatch(/\b1[3-9]\b|\b21\b|old enough|adult|minimum age|age limit/i);
  });

  it('creates the account, signs in and goes to my galaxies', async () => {
    const api = routes();
    const { store } = renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
    expect(await api.to('POST', '/api/auth/sign-up')[0]?.json()).toEqual({
      email: 'vale@example.com',
      password: PASSWORD,
      displayName: 'Commander Vale',
      dateOfBirth: '1990-04-02',
      termsVersion: 'test-1',
      acceptTerms: true,
    });
    expect(store.getState().session.accessToken).toBe('token-new');
  });

  it('only says to check the inbox when the email already had an account', async () => {
    routes({
      'POST /api/auth/sign-in': () => apiError(401, 'INVALID_CREDENTIALS'),
    });
    renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeDefined();
    expect(screen.getByText(/We sent a message to vale@example.com/)).toBeDefined();
  });

  it('says to sign in when the sign-in after sign-up fails for another reason', async () => {
    routes({ 'POST /api/auth/sign-in': () => apiError(429, 'RATE_LIMITED') });
    renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    expect(await screen.findByRole('heading', { name: 'Sign in to continue' })).toBeDefined();
    expect(screen.getByText('RATE_LIMITED happened.')).toBeDefined();
    expect(screen.queryByText(/We sent a message/)).toBeNull();
  });

  it('refuses neutrally and never offers the form again in this browser', async () => {
    routes({
      'POST /api/auth/sign-up': () => apiError(403, 'NOT_ALLOWED', { reason: 'AGE_GATE' }),
    });
    const first = renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    expect(await screen.findByText(REFUSED_MESSAGE)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
    expect(window.localStorage.getItem(SIGN_UP_REFUSED_KEY)).toBe('yes');
    first.unmount();
    renderApp('/sign-up', signedOut());
    expect(screen.getByText(REFUSED_MESSAGE)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
  });

  it('asks again when the Terms changed while the page was open', async () => {
    routes({
      'POST /api/auth/sign-up': () =>
        Response.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'The Terms of Service have changed. Read and accept them again.',
              requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
              details: { reason: 'TERMS_OUTDATED' },
            },
          },
          { status: 409 },
        ),
    });
    renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    expect(await screen.findByText(/The Terms of Service have changed/)).toBeDefined();
    expect((screen.getByLabelText(/I accept the Terms/) as HTMLInputElement).checked).toBe(false);
  });

  it("puts the API's field problems on their fields", async () => {
    routes({
      'POST /api/auth/sign-up': () =>
        apiError(400, 'VALIDATION', {
          issues: [{ path: 'password', message: 'That password is too common. Choose another.' }],
        }),
    });
    renderApp('/sign-up', signedOut());
    await fillForm();
    await submit();
    const field = screen.getByLabelText('Password', { exact: false });
    expect(await screen.findByText('That password is too common. Choose another.')).toBeDefined();
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('builds the date of birth from its three fields', () => {
    expect(dateOfBirth('1990', '4', '2')).toBe('1990-04-02');
    expect(dateOfBirth('1990', '', '2')).toBe('');
  });
});
