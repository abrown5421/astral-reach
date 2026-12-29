// Sign-up, sign-in and the Terms (AR-0054). These answer 401 for a wrong password, not an expired
// token, so they never trigger the refresh (`skipRefresh`). Sign-in's session goes to the store.
import {
  AuthProvidersResponseSchema,
  PendingSignUpResponseSchema,
  SessionResponseSchema,
  SignUpResponseSchema,
  TermsResponseSchema,
  type AuthProvidersResponse,
  type CompleteSignUpRequest,
  type PendingSignUpResponse,
  type SessionResponse,
} from '@astral-reach/sim';
import { api } from '../app/api';
import type { ApiExtraOptions } from '../app/base-query';
import { checkResponse } from '../app/validate';
import { sessionStarted } from './session';

const NO_REFRESH: ApiExtraOptions = { skipRefresh: true };

export interface SignUpInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly dateOfBirth: string;
  readonly termsVersion: string;
}

export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    terms: build.query<{ version: string }, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('auth/terms');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The Terms version', TermsResponseSchema, result.data);
      },
    }),
    signIn: build.mutation<SessionResponse, { email: string; password: string }>({
      async queryFn(body, { dispatch }, _extra, baseQuery) {
        const result = await baseQuery({ url: 'auth/sign-in', method: 'POST', body });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The session', SessionResponseSchema, result.data);
        if ('data' in checked) dispatch(sessionStarted(checked.data));
        return checked;
      },
      extraOptions: NO_REFRESH,
      invalidatesTags: ['Profile'],
    }),
    signUp: build.mutation<{ next: 'sign-in' }, SignUpInput>({
      async queryFn(input, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'auth/sign-up',
          method: 'POST',
          body: { ...input, acceptTerms: true },
        });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The sign-up answer', SignUpResponseSchema, result.data);
      },
      extraOptions: NO_REFRESH,
    }),
    // Provider sign-in (AR-0031): which buttons to show, the identity waiting for the age gate,
    // and finishing its sign-up.
    providers: build.query<AuthProvidersResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('auth/providers');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The sign-in providers', AuthProvidersResponseSchema, result.data);
      },
    }),
    pendingSignUp: build.query<PendingSignUpResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery('auth/social/pending');
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The waiting sign-up', PendingSignUpResponseSchema, result.data);
      },
      extraOptions: NO_REFRESH,
      keepUnusedDataFor: 0,
    }),
    completeSignUp: build.mutation<SessionResponse, Omit<CompleteSignUpRequest, 'acceptTerms'>>({
      async queryFn(input, { dispatch }, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'auth/social/complete',
          method: 'POST',
          body: { ...input, acceptTerms: true },
        });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The session', SessionResponseSchema, result.data);
        if ('data' in checked) dispatch(sessionStarted(checked.data));
        return checked;
      },
      extraOptions: NO_REFRESH,
      invalidatesTags: ['Profile'],
    }),
    acceptTerms: build.mutation<SessionResponse, { termsVersion: string }>({
      async queryFn({ termsVersion }, { dispatch }, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'auth/terms',
          method: 'POST',
          body: { termsVersion, acceptTerms: true },
        });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The session', SessionResponseSchema, result.data);
        if ('data' in checked) dispatch(sessionStarted(checked.data));
        return checked;
      },
    }),
  }),
});

export const {
  useTermsQuery,
  useSignInMutation,
  useSignUpMutation,
  useAcceptTermsMutation,
  useProvidersQuery,
  usePendingSignUpQuery,
  useCompleteSignUpMutation,
} = authApi;
