// The account's own endpoints (AR-0055): profile changes, email verification, password reset,
// sign-in methods (linking, unlinking, adding or changing the password; AR-0033), signing out, and
// deletion. Endpoints that work without a session, or answer 401 for a wrong
// password, skip the refresh.
import {
  AccountClosedResponseSchema,
  EmailVerificationResponseSchema,
  LinkStartResponseSchema,
  ProfileResponseSchema,
  RequestResetResponseSchema,
  SessionResponseSchema,
  type Insignia,
  type LinkStartResponse,
  type ProfileResponse,
  type ProfileUpdate,
  type SessionResponse,
  type SetPasswordRequest,
  type SignInMethod,
  type SignInProvider,
} from '@astral-reach/sim';
import { z } from 'zod';
import { api } from '../app/api';
import type { ApiExtraOptions } from '../app/base-query';
import { checkResponse } from '../app/validate';
import { sessionEnded, sessionStarted, type SignedOutReason } from '../auth/session';

const NO_REFRESH: ApiExtraOptions = { skipRefresh: true };
const NextSignInSchema = z.strictObject({ next: z.literal('sign-in') });
const RevokedSchema = z.strictObject({ revoked: z.number().int().min(0) });

/**
 * Ends the session in the app once the request that ended it has finished (`onQueryStarted`). The
 * cached data goes after that (`SessionCacheReset`); resetting the cache while the request was in
 * flight would abort it.
 */
function endSessionAfter(reason: SignedOutReason, always = false) {
  return async (
    _arg: unknown,
    {
      dispatch,
      queryFulfilled,
    }: { dispatch: (action: unknown) => unknown; queryFulfilled: Promise<unknown> },
  ) => {
    try {
      await queryFulfilled;
    } catch {
      if (!always) return;
    }
    dispatch(sessionEnded(reason));
  };
}

export const accountApi = api.injectEndpoints({
  endpoints: (build) => ({
    updateProfile: build.mutation<ProfileResponse, ProfileUpdate>({
      async queryFn(body, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'me', method: 'PATCH', body });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The profile', ProfileResponseSchema, result.data);
      },
      invalidatesTags: ['Profile'],
    }),
    saveInsignia: build.mutation<ProfileResponse, Insignia>({
      async queryFn(body, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'me/insignia', method: 'PUT', body });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The profile', ProfileResponseSchema, result.data);
      },
      invalidatesTags: ['Profile'],
    }),
    clearInsignia: build.mutation<ProfileResponse, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'me/insignia', method: 'DELETE' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The profile', ProfileResponseSchema, result.data);
      },
      invalidatesTags: ['Profile'],
    }),
    resendVerification: build.mutation<{ emailVerified: boolean }, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'auth/resend-verification', method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', EmailVerificationResponseSchema, result.data);
      },
      invalidatesTags: ['Profile'],
    }),
    verifyEmail: build.mutation<{ emailVerified: boolean }, string>({
      async queryFn(token, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'auth/verify-email',
          method: 'POST',
          body: { token },
        });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', EmailVerificationResponseSchema, result.data);
      },
      extraOptions: NO_REFRESH,
      invalidatesTags: ['Profile'],
    }),
    requestReset: build.mutation<{ next: 'check-email' }, string>({
      async queryFn(email, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'auth/request-reset',
          method: 'POST',
          body: { email },
        });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', RequestResetResponseSchema, result.data);
      },
      extraOptions: NO_REFRESH,
    }),
    resetPassword: build.mutation<{ next: 'sign-in' }, { token: string; password: string }>({
      async queryFn(body, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'auth/reset-password', method: 'POST', body });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', NextSignInSchema, result.data);
      },
      extraOptions: NO_REFRESH,
      // A reset ends every session, this one included.
      async onQueryStarted(_arg, { dispatch, getState, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        const { status } = (getState() as unknown as { session: { status: string } }).session;
        if (status === 'signed-in') dispatch(sessionEnded('signed-out'));
      },
    }),
    /** Where to send the browser to link a provider; the API binds the flow to this account. */
    startLink: build.mutation<LinkStartResponse, SignInProvider>({
      async queryFn(provider, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: `me/sign-in-methods/${provider}/link`,
          method: 'POST',
        });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', LinkStartResponseSchema, result.data);
      },
    }),
    unlinkMethod: build.mutation<ProfileResponse, SignInMethod>({
      async queryFn(method, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: `me/sign-in-methods/${method}`, method: 'DELETE' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The profile', ProfileResponseSchema, result.data);
      },
      invalidatesTags: ['Profile'],
    }),
    /** Adds or changes the password. A change ends other sessions; this one gets a new token. */
    setPassword: build.mutation<SessionResponse, SetPasswordRequest>({
      async queryFn(body, { dispatch }, _extra, baseQuery) {
        const result = await baseQuery({ url: 'me/password', method: 'PUT', body });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The session', SessionResponseSchema, result.data);
        if ('data' in checked) dispatch(sessionStarted(checked.data));
        return checked;
      },
      // A wrong current password answers 403, not 401: no refresh needed.
      invalidatesTags: ['Profile'],
    }),
    signOut: build.mutation<null, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'auth/sign-out', method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        return { data: null };
      },
      extraOptions: NO_REFRESH,
      // Signed out in the app either way: the cookie is the API's to clear.
      onQueryStarted: endSessionAfter('signed-out', true),
    }),
    signOutEverywhere: build.mutation<{ revoked: number }, undefined>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: 'auth/sign-out-all', method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        const checked = checkResponse('The answer', RevokedSchema, result.data);
        // Every refresh token is revoked; clear this browser's cookie too.
        await baseQuery({ url: 'auth/sign-out', method: 'POST' });
        return checked;
      },
      onQueryStarted: endSessionAfter('signed-out'),
    }),
    /** Where to send the browser to prove it's the owner again with a linked provider (AR-0402). */
    startReauth: build.mutation<LinkStartResponse, SignInProvider>({
      async queryFn(provider, _api, _extra, baseQuery) {
        const result = await baseQuery({ url: `me/reauth/${provider}`, method: 'POST' });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', LinkStartResponseSchema, result.data);
      },
    }),
    /** Deletes with the password, or with no password after re-authenticating (AR-0402). */
    deleteAccount: build.mutation<{ final: true }, string | undefined>({
      async queryFn(password, _api, _extra, baseQuery) {
        const result = await baseQuery({
          url: 'me/delete',
          method: 'POST',
          body: password === undefined ? {} : { password },
        });
        if (result.error !== undefined) return { error: result.error };
        return checkResponse('The answer', AccountClosedResponseSchema, result.data);
      },
      extraOptions: NO_REFRESH,
      onQueryStarted: endSessionAfter('account-deleted'),
    }),
  }),
});

export const {
  useUpdateProfileMutation,
  useSaveInsigniaMutation,
  useClearInsigniaMutation,
  useResendVerificationMutation,
  useVerifyEmailMutation,
  useRequestResetMutation,
  useResetPasswordMutation,
  useStartLinkMutation,
  useStartReauthMutation,
  useUnlinkMethodMutation,
  useSetPasswordMutation,
  useSignOutMutation,
  useSignOutEverywhereMutation,
  useDeleteAccountMutation,
} = accountApi;
