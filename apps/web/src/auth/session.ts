// The session (AR-0052): who is signed in and their access token, held only in memory (the Redux
// store), never in local or session storage. The refresh token is an httpOnly cookie the browser
// sends to `/api/auth` by itself; the app never sees it. Reloading the page loses the access
// token, so the app refreshes silently on load (restoreSession).
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { SessionResponse } from '@astral-reach/sim';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

/**
 * Why the player is signed out: never signed in this visit, signed out, the session ended, or the
 * account was deleted.
 */
export type SignedOutReason = 'none' | 'signed-out' | 'session-ended' | 'account-deleted';

export interface SessionState {
  readonly status: SessionStatus;
  readonly accessToken: string | null;
  readonly accountId: string | null;
  /** When the access token expires, epoch ms (server time). */
  readonly expiresAt: number | null;
  readonly mustAcceptTerms: boolean;
  readonly signedOutReason: SignedOutReason;
}

const initialState: SessionState = {
  status: 'unknown',
  accessToken: null,
  accountId: null,
  expiresAt: null,
  mustAcceptTerms: false,
  signedOutReason: 'none',
};

export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    /** A new access token: sign-in or refresh. */
    sessionStarted(_state, action: PayloadAction<SessionResponse>): SessionState {
      const { accessToken, accountId, expiresAt, mustAcceptTerms } = action.payload;
      return {
        status: 'signed-in',
        accessToken,
        accountId,
        expiresAt,
        mustAcceptTerms,
        signedOutReason: 'none',
      };
    },
    /** No session: signing out, a failed refresh, or none to restore on load. */
    sessionEnded(_state, action: PayloadAction<SignedOutReason>): SessionState {
      return { ...initialState, status: 'signed-out', signedOutReason: action.payload };
    },
  },
});

export const { sessionStarted, sessionEnded } = sessionSlice.actions;

export const selectSession = (state: { readonly session: SessionState }) => state.session;
