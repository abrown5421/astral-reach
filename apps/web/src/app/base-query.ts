// The base query every endpoint uses (AR-0052):
//
// - calls `/api` on the app's own address (0091), with the access token from memory;
// - on a 401, refreshes once (POST /api/auth/refresh with the CSRF header, AR-0026), stores the new
//   token and retries the request; requests that fail together share one refresh;
// - if the refresh fails, ends the session, and the app goes to sign-in (RequireSession);
// - turns every failure into an `ApiError` (api-error.ts).
//
// Endpoints that can 401 for other reasons (a wrong password) pass `extraOptions: { skipRefresh:
// true }`.
import { CSRF_HEADER, CSRF_HEADER_VALUE, SessionResponseSchema } from '@astral-reach/sim';
import {
  fetchBaseQuery,
  type BaseQueryApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryMeta,
} from '@reduxjs/toolkit/query';
import { sessionEnded, sessionStarted, type SessionState } from '../auth/session';
import { apiBaseUrl } from '../settings';
import { toApiError, type ApiError } from './api-error';

export const REFRESH_PATH = 'auth/refresh';

export interface ApiExtraOptions {
  /** Don't try a refresh when this request answers 401. */
  readonly skipRefresh?: boolean;
}

type State = { readonly session: SessionState };

const raw = fetchBaseQuery({
  baseUrl: apiBaseUrl(),
  credentials: 'same-origin',
  prepareHeaders: (headers, { getState, arg }) => {
    // Every request carries the CSRF header: the routes that set or use the refresh cookie
    // (sign-up, sign-in, refresh, sign-out) refuse requests without it (AR-0026).
    headers.set(CSRF_HEADER, CSRF_HEADER_VALUE);
    // The refresh authenticates with its cookie alone.
    const url = typeof arg === 'string' ? arg : arg.url;
    const token = (getState() as State).session.accessToken;
    if (token !== null && url !== REFRESH_PATH) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

/** One refresh in flight per store; every request that hit a 401 meanwhile waits for it. */
const refreshing = new WeakMap<BaseQueryApi['dispatch'], Promise<boolean>>();

/**
 * Refreshes the access token, sharing any refresh already in flight. Resolves true when there is a
 * new token; on failure it has ended the session (`reason`).
 */
export function refreshSession(
  api: Pick<
    BaseQueryApi,
    'dispatch' | 'getState' | 'signal' | 'abort' | 'extra' | 'endpoint' | 'type'
  >,
  reason: 'session-ended' | 'none',
): Promise<boolean> {
  const pending = refreshing.get(api.dispatch);
  if (pending !== undefined) return pending;
  const attempt = (async () => {
    const result = await raw(
      {
        url: REFRESH_PATH,
        method: 'POST',
        headers: { [CSRF_HEADER]: CSRF_HEADER_VALUE },
      },
      api as BaseQueryApi,
      {},
    );
    const session = SessionResponseSchema.safeParse(result.data);
    if (result.error === undefined && session.success) {
      api.dispatch(sessionStarted(session.data));
      return true;
    }
    api.dispatch(sessionEnded(reason));
    return false;
  })().finally(() => refreshing.delete(api.dispatch));
  refreshing.set(api.dispatch, attempt);
  return attempt;
}

export const baseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  ApiError,
  ApiExtraOptions,
  FetchBaseQueryMeta
> = async (args, api, extraOptions) => {
  let result = await raw(args, api, {});
  if (result.error?.status === 401 && extraOptions?.skipRefresh !== true) {
    const wasSignedIn = (api.getState() as State).session.status === 'signed-in';
    const refreshed = await refreshSession(api, wasSignedIn ? 'session-ended' : 'none');
    if (refreshed) result = await raw(args, api, {});
  }
  if (result.error !== undefined) return { error: toApiError(result.error, result.meta?.response) };
  return result.meta === undefined
    ? { data: result.data }
    : { data: result.data, meta: result.meta };
};
