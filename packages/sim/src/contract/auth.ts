// The sign-in session contract (AR-0025, AR-0026): what the API returns when it issues an access
// token, and the header the web app sends on cookie-authenticated auth requests. The age gate and
// Terms (AR-0027): what every sign-up sends before an account exists.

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
  /** The account accepted an older Terms version; the app asks again (`POST /api/auth/terms`). */
  mustAcceptTerms: z.boolean(),
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

/** Whether year-month-day names a real calendar day (no clock involved). */
function isCalendarDate(text: string): boolean {
  const [year = 0, month = 0, day = 0] = text.split('-').map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return year >= 1900 && days !== undefined && day >= 1 && day <= days;
}

/**
 * A date of birth, `YYYY-MM-DD`. Only sent to the age gate, which keeps the result and never the
 * date (0053). The messages never mention an age.
 */
export const DateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date as YYYY-MM-DD.')
  .refine(isCalendarDate, 'Enter a real date.');

/** A Terms of Service version, as the API's `TERMS_VERSION` setting names it. */
export const TermsVersionSchema = z.string().regex(/^[A-Za-z0-9._-]{1,40}$/);

/** The age gate and Terms step that every sign-up includes (AR-0027). */
export const AgeGateSchema = z.strictObject({
  dateOfBirth: DateOfBirthSchema,
  /** The Terms version the player was shown and accepted; must be the current one. */
  termsVersion: TermsVersionSchema,
  acceptTerms: z.literal(true),
});
export type AgeGate = z.infer<typeof AgeGateSchema>;

/** `GET /api/auth/terms`: the Terms version sign-up must accept. */
export const TermsResponseSchema = z.strictObject({ version: TermsVersionSchema });

/** `POST /api/auth/terms`: a signed-in player accepts the current Terms again. */
export const AcceptTermsSchema = z.strictObject({
  termsVersion: TermsVersionSchema,
  acceptTerms: z.literal(true),
});
