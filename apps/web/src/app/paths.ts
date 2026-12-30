// The app's paths (AR-0053), in one place so links and redirects agree.
export const PATHS = {
  home: '/',
  signIn: '/sign-in',
  signUp: '/sign-up',
  /** Finishing a provider sign-up: the age gate and Terms (AR-0031). */
  continueSignUp: '/sign-up/continue',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',
  account: '/account',
  galaxies: '/galaxies',
  /** Begin Expedition (AR-0099). */
  beginExpedition: '/galaxies/begin',
  /** Join a friend's galaxy by invite code (AR-0099). */
  joinGalaxy: '/galaxies/join',
  galaxy: (galaxyId: string) => `/galaxy/${encodeURIComponent(galaxyId)}`,
} as const;

/** Where sign-in sends the player back to, carried in the router's location state. */
export interface ReturnState {
  readonly from: string;
}

/**
 * The path to return to after signing in: the one in the location state if it's a path inside
 * this app (starts with one `/`), otherwise "my galaxies". Never an outside address.
 */
export function returnPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = (state as { from: unknown }).from;
    if (typeof from === 'string' && /^\/(?![/\\])/.test(from) && !from.startsWith(PATHS.signIn)) {
      return from;
    }
  }
  return PATHS.galaxies;
}
