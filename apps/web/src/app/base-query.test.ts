import { CSRF_HEADER, CSRF_HEADER_VALUE } from '@astral-reach/sim';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { restoreSession } from '../auth/restore';
import { sessionStarted } from '../auth/session';
import { viewApi } from '../galaxy/view-api';
import { api } from './api';
import { makeStore } from './store';
import { ACCOUNT_ID, REQUEST_ID, apiError, fakeFetch, session } from './test-fetch';
import { checkResponse } from './validate';
import { CommanderViewBodySchema } from '@astral-reach/sim';

const probeApi = api.injectEndpoints({
  endpoints: (build) => ({
    probe: build.query<unknown, string>({ query: (path) => path }),
    probeNoRefresh: build.query<unknown, string>({
      query: (path) => path,
      extraOptions: { skipRefresh: true },
    }),
  }),
});

const bearer = (request: Request) => request.headers.get('Authorization');

/** /api/me answers 200 only for the "fresh" token, 401 otherwise. */
const me = (request: Request) =>
  bearer(request) === 'Bearer fresh'
    ? Response.json({ accountId: ACCOUNT_ID })
    : apiError(401, 'UNAUTHENTICATED');

function signedInStore(token = 'stale') {
  const store = makeStore();
  store.dispatch(sessionStarted(session(token)));
  return store;
}

describe('the API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the access token from memory, never from storage', async () => {
    const { to } = fakeFetch({ 'GET /api/me': me });
    const store = signedInStore('fresh');
    const result = await store.dispatch(probeApi.endpoints.probe.initiate('me'));
    expect(result.data).toEqual({ accountId: ACCOUNT_ID });
    expect(to('GET', '/api/me').map(bearer)).toEqual(['Bearer fresh']);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('sends the CSRF header with every request (sign-up and sign-in need it)', async () => {
    const { to } = fakeFetch({ 'GET /api/me': me });
    const store = signedInStore('fresh');
    await store.dispatch(probeApi.endpoints.probeNoRefresh.initiate('me'));
    expect(to('GET', '/api/me')[0]?.headers.get(CSRF_HEADER)).toBe(CSRF_HEADER_VALUE);
  });

  it('refreshes an expired token once, with the CSRF header, and retries', async () => {
    const { to } = fakeFetch({
      'GET /api/me': me,
      'POST /api/auth/refresh': () => Response.json(session('fresh')),
    });
    const store = signedInStore('stale');
    const result = await store.dispatch(probeApi.endpoints.probe.initiate('me'));
    expect(result.data).toEqual({ accountId: ACCOUNT_ID });
    const [refresh] = to('POST', '/api/auth/refresh');
    expect(refresh?.headers.get(CSRF_HEADER)).toBe(CSRF_HEADER_VALUE);
    expect(refresh === undefined ? 'missing' : bearer(refresh)).toBeNull();
    expect(to('GET', '/api/me').map(bearer)).toEqual(['Bearer stale', 'Bearer fresh']);
    expect(store.getState().session).toMatchObject({ status: 'signed-in', accessToken: 'fresh' });
  });

  it('shares one refresh among many requests that fail together', async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { to } = fakeFetch({
      'GET /api/me': me,
      'POST /api/auth/refresh': async () => {
        await gate;
        return Response.json(session('fresh'));
      },
    });
    const store = signedInStore('stale');
    const paths = ['me?a', 'me?b', 'me?c', 'me?d', 'me?e'];
    const pending = paths.map((path) => store.dispatch(probeApi.endpoints.probe.initiate(path)));
    await vi.waitFor(() => expect(to('GET', '/api/me')).toHaveLength(5));
    release();
    const results = await Promise.all(pending);
    expect(results.every((r) => r.isSuccess)).toBe(true);
    expect(to('POST', '/api/auth/refresh')).toHaveLength(1);
    expect(to('GET', '/api/me')).toHaveLength(10);
  });

  it('ends the session when the refresh fails', async () => {
    fakeFetch({
      'GET /api/me': me,
      'POST /api/auth/refresh': () => apiError(401, 'UNAUTHENTICATED', { reason: 'EXPIRED' }),
    });
    const store = signedInStore('stale');
    const result = await store.dispatch(probeApi.endpoints.probe.initiate('me'));
    expect(result.error).toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
      requestId: REQUEST_ID,
    });
    expect(store.getState().session).toMatchObject({
      status: 'signed-out',
      accessToken: null,
      signedOutReason: 'session-ended',
    });
  });

  it('doesn’t refresh when the endpoint says a 401 means something else', async () => {
    const { to } = fakeFetch({
      'GET /api/me': () => apiError(401, 'UNAUTHENTICATED', { reason: 'INVALID_CREDENTIALS' }),
    });
    const store = signedInStore('stale');
    const result = await store.dispatch(probeApi.endpoints.probeNoRefresh.initiate('me'));
    expect(result.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      details: { reason: 'INVALID_CREDENTIALS' },
    });
    expect(to('POST', '/api/auth/refresh')).toHaveLength(0);
    expect(store.getState().session.status).toBe('signed-in');
  });

  describe('restoring the session on load', () => {
    it('keeps the player signed in after a reload', async () => {
      fakeFetch({ 'POST /api/auth/refresh': () => Response.json(session('fresh')) });
      const store = makeStore();
      expect(store.getState().session.status).toBe('unknown');
      await expect(restoreSession(store)).resolves.toBe(true);
      expect(store.getState().session).toMatchObject({
        status: 'signed-in',
        accessToken: 'fresh',
        accountId: ACCOUNT_ID,
      });
    });

    it('is simply signed out without a session, not "ended"', async () => {
      fakeFetch({
        'POST /api/auth/refresh': () => apiError(401, 'UNAUTHENTICATED', { reason: 'MISSING' }),
      });
      const store = makeStore();
      await expect(restoreSession(store)).resolves.toBe(false);
      expect(store.getState().session).toMatchObject({
        status: 'signed-out',
        signedOutReason: 'none',
      });
    });
  });

  describe('errors', () => {
    it('keeps the API’s error code, message, details and request ID', async () => {
      fakeFetch({
        'GET /api/galaxies/x/view': () => apiError(404, 'NOT_FOUND', { what: 'galaxy' }),
      });
      const result = await signedInStore().dispatch(
        probeApi.endpoints.probe.initiate('galaxies/x/view'),
      );
      expect(result.error).toEqual({
        status: 404,
        code: 'NOT_FOUND',
        message: 'NOT_FOUND happened.',
        requestId: REQUEST_ID,
        details: { what: 'galaxy' },
      });
    });

    it('makes anything else UNEXPECTED, keeping the request ID header', async () => {
      fakeFetch({
        'GET /api/me': () =>
          new Response('<h1>Bad gateway</h1>', {
            status: 502,
            headers: { 'X-Request-Id': REQUEST_ID },
          }),
      });
      const result = await signedInStore().dispatch(probeApi.endpoints.probe.initiate('me'));
      expect(result.error).toMatchObject({
        status: 502,
        code: 'UNEXPECTED',
        requestId: REQUEST_ID,
      });
    });

    it('says when the server can’t be reached', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
      );
      const result = await signedInStore().dispatch(probeApi.endpoints.probe.initiate('me'));
      expect(result.error).toMatchObject({ status: 0, code: 'UNEXPECTED' });
    });
  });

  describe('checking the Commander view', () => {
    const view = {
      galaxyId: 'galaxy-1',
      commanderId: 'commander-a',
      computedAt: 1_767_225_600_000,
      gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
      parts: { galaxy: {} },
      texts: {},
    };

    // `GET /view` answers `{ view }` (ViewResponseSchema).
    it('passes a view that matches its schema', async () => {
      fakeFetch({ 'GET /api/galaxies/galaxy-1/view': () => Response.json({ view }) });
      const result = await signedInStore().dispatch(
        viewApi.endpoints.commanderView.initiate('galaxy-1'),
      );
      expect(result.data?.view).toEqual(view);
      expect(typeof result.data?.receivedAt).toBe('number');
    });

    it('fails a view that doesn’t, in development builds', async () => {
      fakeFetch({
        'GET /api/galaxies/galaxy-1/view': () =>
          Response.json({ view: { ...view, computedAt: 'soon' } }),
      });
      const result = await signedInStore().dispatch(
        viewApi.endpoints.commanderView.initiate('galaxy-1'),
      );
      expect(result.error).toMatchObject({ code: 'INVALID_RESPONSE' });
      expect((result.error as { message: string }).message).toMatch(/view\.computedAt/);
    });

    it('skips the check in production builds', () => {
      expect(checkResponse('The view', CommanderViewBodySchema, { nonsense: true }, false)).toEqual(
        { data: { nonsense: true } },
      );
    });
  });
});
