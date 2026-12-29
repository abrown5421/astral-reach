// The sign-in session contract (AR-0025, AR-0026): what the API returns when it issues an access
// token, and the header the web app sends on cookie-authenticated auth requests. The age gate and
// Terms (AR-0027): what every sign-up sends before an account exists.

import { z } from 'zod';
import { AccountIdSchema } from './accounts.js';
import { DisplayNameSchema } from './profile.js';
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

/** An email address as a player types it; the API trims and lowercases it. */
export const EmailAddressSchema = z
  .string()
  .trim()
  .max(254, 'Enter a valid email address.')
  .pipe(z.email('Enter a valid email address.'));

/**
 * A password as sent. The API checks the rules (12 to 128 characters, not a common password, not
 * built from the email or display name; AR-0028) and answers with a clear message; this only caps
 * the size.
 */
export const PasswordSchema = z
  .string()
  .min(1, 'Enter a password.')
  .max(1024, 'Use at most 128 characters.');

/** `POST /api/auth/sign-up` (AR-0028): the account's details plus the age gate and Terms. */
export const SignUpRequestSchema = AgeGateSchema.extend({
  email: EmailAddressSchema,
  password: PasswordSchema,
  /** The display name rule (AR-0035): length, visible characters, and the blocklist. */
  displayName: DisplayNameSchema,
});
export type SignUpRequest = z.infer<typeof SignUpRequestSchema>;

/**
 * The sign-up answer, the same whether or not the email already had an account (0109). The app
 * signs in next with the same email and password.
 */
export const SignUpResponseSchema = z.strictObject({ next: z.literal('sign-in') });

/** `POST /api/auth/sign-in` (AR-0028). Answers a `SessionResponse`. */
export const SignInRequestSchema = z.strictObject({
  email: EmailAddressSchema,
  password: PasswordSchema,
});

/** `POST /api/auth/verify-email` (AR-0029): the token from the verification link. */
export const VerifyEmailRequestSchema = z.strictObject({
  token: z.string().min(1, 'The link is incomplete.').max(200),
});

/**
 * Whether the account's email is verified: the answer to verify-email (always true) and to
 * resend-verification (true if there was nothing to send).
 */
export const EmailVerificationResponseSchema = z.strictObject({ emailVerified: z.boolean() });

/** `POST /api/auth/request-reset` (AR-0030). */
export const RequestResetSchema = z.strictObject({ email: EmailAddressSchema });

/** The answer to a reset request, the same whether or not the email has an account. */
export const RequestResetResponseSchema = z.strictObject({ next: z.literal('check-email') });

/** `POST /api/auth/reset-password` (AR-0030): the token from the reset link and a new password. */
export const ResetPasswordSchema = z.strictObject({
  token: z.string().min(1, 'The link is incomplete.').max(200),
  password: PasswordSchema,
});

/**
 * The sign-in providers (AR-0031, AR-0032): standard OAuth 2.0 / OpenID Connect, handled by the
 * API.
 */
export const SignInProviderSchema = z.enum(['google', 'discord']);
export type SignInProvider = z.infer<typeof SignInProviderSchema>;

/** `GET /api/auth/providers`: which providers this server has set up (client ID and secret). */
export const AuthProvidersResponseSchema = z.strictObject({
  google: z.boolean(),
  discord: z.boolean(),
});
export type AuthProvidersResponse = z.infer<typeof AuthProvidersResponseSchema>;

/**
 * Why a provider sign-in came back to the sign-in page, as its `?error=` value:
 * - `cancelled`: the player said no at the provider;
 * - `failed`: the answer couldn't be checked (a stale or forged state, a bad token), or the
 *   provider was unreachable;
 * - `email-in-use`: a new identity whose email belongs to another account (never merged);
 * - `email-unverified`: the provider hasn't verified the email (Discord requires it);
 * - `account-unavailable`: the identity's account can no longer sign in;
 * - `not-configured`: this server has no client set up for the provider.
 * - `busy`: the provider rate-limited this server (AR-0401); try again in a minute.
 */
export const SocialSignInErrorSchema = z.enum([
  'cancelled',
  'failed',
  'email-in-use',
  'email-unverified',
  'account-unavailable',
  'not-configured',
  'busy',
]);
export type SocialSignInError = z.infer<typeof SocialSignInErrorSchema>;

/**
 * `GET /api/auth/social/pending`: a new provider identity waiting for the age and Terms step
 * (AR-0027) before its account exists. `displayName` is the provider's suggestion, possibly empty.
 */
export const PendingSignUpResponseSchema = z.strictObject({
  provider: SignInProviderSchema,
  email: EmailAddressSchema.nullable(),
  emailVerified: z.boolean(),
  displayName: z.string().max(100),
  /** The path in the web app to go to once the account exists. */
  returnTo: z.string().max(500),
});
export type PendingSignUpResponse = z.infer<typeof PendingSignUpResponseSchema>;

/** `POST /api/auth/social/complete`: the age gate, the Terms and a display name. */
export const CompleteSignUpRequestSchema = AgeGateSchema.extend({ displayName: DisplayNameSchema });
export type CompleteSignUpRequest = z.infer<typeof CompleteSignUpRequestSchema>;

/**
 * `POST /api/me/sign-in-methods/:provider/link` (AR-0033) and `POST /api/me/reauth/:provider`
 * (AR-0402): where to send the browser for the provider's flow. The answer also sets the flow
 * cookie, bound to the signed-in account.
 */
export const LinkStartResponseSchema = z.strictObject({ url: z.url().max(2000) });
export type LinkStartResponse = z.infer<typeof LinkStartResponseSchema>;

/**
 * How linking came out, as the account page's `?link=` names it (with `&provider=`):
 * - `linked`: the provider is now a way to sign in to this account;
 * - `identity-taken`: that provider account is already linked to another account (never moved);
 * - `already-linked`: this account already has a different account at that provider;
 * - `account-unavailable`: the account can no longer sign in;
 * - the provider failures sign-in shares: `cancelled`, `failed`, `busy`, `email-unverified`,
 *   `not-configured`.
 */
export const LinkResultSchema = z.enum([
  'linked',
  'identity-taken',
  'already-linked',
  'account-unavailable',
  'cancelled',
  'failed',
  'busy',
  'email-unverified',
  'not-configured',
]);
export type LinkResult = z.infer<typeof LinkResultSchema>;

/**
 * `PUT /api/me/password` (AR-0033): add a password, or change it. Changing needs the current one;
 * adding needs an email on the account to sign in with. The new one follows AR-0028's rules.
 */
export const SetPasswordRequestSchema = z.strictObject({
  currentPassword: PasswordSchema.optional(),
  newPassword: PasswordSchema,
});
export type SetPasswordRequest = z.infer<typeof SetPasswordRequestSchema>;

/**
 * How a re-authentication came out (AR-0402), as the account page's `?reauth=` names it (with
 * `&provider=`):
 * - `confirmed`: the linked account signed in again; the next five minutes may delete the account;
 * - `wrong-identity`: a different account at that provider came back;
 * - `account-unavailable`: the account can no longer sign in;
 * - the provider failures sign-in shares: `cancelled`, `failed`, `busy`, `email-unverified`,
 *   `not-configured`.
 */
export const ReauthResultSchema = z.enum([
  'confirmed',
  'wrong-identity',
  'account-unavailable',
  'cancelled',
  'failed',
  'busy',
  'email-unverified',
  'not-configured',
]);
export type ReauthResult = z.infer<typeof ReauthResultSchema>;
