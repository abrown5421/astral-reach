// The debug panel's API calls (AR-0061; 0051): the dev routes under `/api/dev`, which only local
// and test APIs serve. This module is part of the dev-only debug chunk, so production builds don't
// contain it.
import {
  CommandResponseSchema,
  DevClockResponseSchema,
  DevGalaxyListResponseSchema,
  DevGalaxyResetResponseSchema,
  DevGalaxyStateResponseSchema,
  ScenarioListResponseSchema,
  ScenarioLoadResponseSchema,
  SessionResponseSchema,
  type CommandResponse,
  type DevClockResponse,
  type DevClockSkipRequest,
  type DevGalaxyListResponse,
  type DevGalaxyResetResponse,
  type DevGalaxyStateResponse,
  type ScenarioListResponse,
  type ScenarioLoadResponse,
  type SessionResponse,
} from '@astral-reach/sim';
import type { FetchArgs } from '@reduxjs/toolkit/query';
import { useDispatch } from 'react-redux';
import type { z } from 'zod';
import { api } from '../app/api';
import type { ApiError } from '../app/api-error';
import { checkResponse, type Checked } from '../app/validate';
import { sessionStarted } from '../auth/session';
import { eventsReceived } from '../galaxy/feed';
import { viewApi } from '../galaxy/view-api';

type BaseQueryResult = { data?: unknown; error?: ApiError | undefined };
type BaseQuery = (arg: string | FetchArgs) => PromiseLike<BaseQueryResult> | BaseQueryResult;

async function call<Schema extends z.ZodType>(
  baseQuery: BaseQuery,
  what: string,
  schema: Schema,
  arg: string | FetchArgs,
): Promise<Checked<z.output<Schema>>> {
  const result = await baseQuery(arg);
  if (result.error !== undefined) return { error: result.error };
  return checkResponse(what, schema, result.data, true);
}

export const debugApi = api.injectEndpoints({
  endpoints: (build) => ({
    devClock: build.query<DevClockResponse, string | null>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        const query = galaxyId === null ? '' : `?galaxyId=${encodeURIComponent(galaxyId)}`;
        return await call(baseQuery, 'The dev clock', DevClockResponseSchema, `dev/clock${query}`);
      },
      providesTags: ['DevClock'],
    }),
    skipClock: build.mutation<DevClockResponse, DevClockSkipRequest>({
      async queryFn(body, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The dev clock', DevClockResponseSchema, {
          url: 'dev/clock/skip',
          method: 'POST',
          body,
        });
      },
      invalidatesTags: ['DevClock', 'View'],
    }),
    resetClock: build.mutation<DevClockResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The dev clock', DevClockResponseSchema, {
          url: 'dev/clock/reset',
          method: 'POST',
        });
      },
      invalidatesTags: ['DevClock', 'View'],
    }),
    scenarios: build.query<ScenarioListResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The scenarios', ScenarioListResponseSchema, 'dev/scenarios');
      },
    }),
    loadScenario: build.mutation<ScenarioLoadResponse, string>({
      async queryFn(name, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The scenario load', ScenarioLoadResponseSchema, {
          url: `dev/scenarios/${encodeURIComponent(name)}/load`,
          method: 'POST',
        });
      },
      invalidatesTags: ['DevClock', 'DevGalaxies', 'View'],
    }),
    devGalaxies: build.query<DevGalaxyListResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The galaxies', DevGalaxyListResponseSchema, 'dev/galaxies');
      },
      providesTags: ['DevGalaxies'],
    }),
    galaxyState: build.query<DevGalaxyStateResponse, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        return await call(
          baseQuery,
          'The galaxy state',
          DevGalaxyStateResponseSchema,
          `dev/galaxies/${encodeURIComponent(galaxyId)}/state`,
        );
      },
      keepUnusedDataFor: 0,
    }),
    resetGalaxy: build.mutation<DevGalaxyResetResponse, string>({
      async queryFn(galaxyId, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The galaxy reset', DevGalaxyResetResponseSchema, {
          url: `dev/galaxies/${encodeURIComponent(galaxyId)}/reset`,
          method: 'POST',
        });
      },
      invalidatesTags: ['DevGalaxies', 'View'],
    }),
    // Returns the new session without starting it: the caller resets the cache first (useDevSignIn),
    // because resetting from inside the mutation would abort the mutation itself.
    signInAs: build.mutation<SessionResponse, string>({
      async queryFn(accountId, _api, _extra, baseQuery) {
        return await call(baseQuery, 'The dev sign-in', SessionResponseSchema, {
          url: 'dev/sign-in-as',
          method: 'POST',
          body: { accountId },
        });
      },
    }),
    runDevAction: build.mutation<
      CommandResponse,
      { galaxyId: string; action: Record<string, unknown> }
    >({
      async queryFn({ galaxyId, action }, { dispatch }, _extra, baseQuery) {
        const checked = await call(baseQuery, 'The dev action answer', CommandResponseSchema, {
          url: `dev/galaxies/${encodeURIComponent(galaxyId)}/actions`,
          method: 'POST',
          body: action,
        });
        if ('error' in checked) return checked;
        const { view, events } = checked.data;
        dispatch(
          viewApi.util.upsertQueryData('commanderView', galaxyId, { view, receivedAt: Date.now() }),
        );
        dispatch(eventsReceived({ galaxyId, events }));
        return { data: checked.data };
      },
    }),
  }),
});

export const {
  useDevClockQuery,
  useSkipClockMutation,
  useResetClockMutation,
  useScenariosQuery,
  useLoadScenarioMutation,
  useDevGalaxiesQuery,
  useLazyGalaxyStateQuery,
  useResetGalaxyMutation,
  useSignInAsMutation,
  useRunDevActionMutation,
} = debugApi;

/** Signs in as a dev account: everything cached belonged to the previous account, so it goes first. */
export function useDevSignIn() {
  const [signInAs, state] = useSignInAsMutation();
  const dispatch = useDispatch();
  const signIn = async (accountId: string) => {
    const session = await signInAs(accountId).unwrap();
    dispatch(api.util.resetApiState());
    dispatch(sessionStarted(session));
  };
  return [signIn, state] as const;
}
