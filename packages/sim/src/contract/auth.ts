// The sign-in session contract (AR-0025, AR-0026): what the API returns when it issues an access
// token, and the header the web app sends on cookie-authenticated auth requests.

import { z } from 'zod';
import { AccountIdSchema } from './accounts.js';
import { RealTimestampSchema } from '../time/index.js';

/**
 * The CSRF guard (AR-0026): refresh and sign-out require this header with this value. A browser
 * only sends a custom header from the app's own scripts (other sites would need a CORS preflight
 * the API refuses), so a forged cross-site form or link can't use the refresh cookie.
 */
export const CSRF_HEADER = 'X-Requested-With';
export const CSRF_HEADER_VALUE = 'astral-reach';

/** A new access token (sign-in, refresh, and the dev routes). */
export const SessionResponseSchema = z.strictObject({
  accessToken: z.string().min(1),
  /** When the access token expires, epoch ms. */
  expiresAt: RealTimestampSchema,
  accountId: AccountIdSchema,
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;
