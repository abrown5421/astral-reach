// The tuning registry: every provisional or settled number the rules use (0090 T2).
//
// Add entries with the ticket that needs them, grouped by area. Each one carries its unit, a short
// description, and the numbers question it belongs to until a decision settles it. Values that
// change generation belong to the generator version (AR-0006).

import { gameYears, GameDurationSchema } from '../time/index.js';
import { z } from 'zod';
import { defineTuning, entry } from './define.js';

export const tuning = defineTuning({
  engine: {
    maxTimerResolutionsPerAdvance: entry({
      schema: z.number().int().min(1),
      value: 10_000,
      unit: 'count',
      description:
        'Safety limit: the most timers one advanceTo call may resolve before returning a typed error instead of looping forever.',
      source: { engine: 'AR-0010' },
    }),
    maxRequestBodyBytes: entry({
      schema: z.number().int().min(1024),
      value: 100 * 1024,
      unit: 'bytes',
      description:
        'The largest JSON request body the API accepts; larger bodies get 413. Commands are small, so 100 KiB leaves wide room.',
      source: { engine: 'AR-0013' },
    }),
    commandAttempts: entry({
      schema: z.number().int().min(1).max(20),
      value: 5,
      unit: 'count',
      description:
        'How many times the command path loads, applies and saves before giving up on a galaxy that keeps changing underneath it (409).',
      source: { engine: 'AR-0020' },
    }),
    defaultRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 300,
      unit: 'count',
      description:
        'The general rate limit on the command and read paths: requests one client IP may make per window before 429. Generous, since the client polls views; abuse protection, not pacing.',
      source: { engine: 'AR-0022' },
    }),
    defaultRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the general rate limit counts over.',
      source: { engine: 'AR-0022' },
    }),
    accessTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description:
        'How long an access token (a signed JWT) is valid, in real milliseconds. Short, because a stolen token works until it expires; refresh tokens (AR-0026) renew it.',
      source: { engine: 'AR-0025' },
    }),
    refreshTokenLifetime: entry({
      schema: z
        .number()
        .int()
        .min(60 * 60_000),
      value: 30 * 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long a refresh token is valid, in real milliseconds (30 days). Each refresh replaces it with a new one, so an active player stays signed in; 30 days without a visit signs them out.',
      source: { engine: 'AR-0026' },
    }),
    signInRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 10,
      unit: 'count',
      description:
        'Sign-in attempts (POST /api/auth/sign-in) allowed per window, counted separately for each client IP and each email address, before 429. Slows password guessing. Malformed requests do not count.',
      source: { engine: 'AR-0028' },
    }),
    signInRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the sign-in limit counts over.',
      source: { engine: 'AR-0028' },
    }),
    signUpRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 10,
      unit: 'count',
      description:
        'Sign-ups (POST /api/auth/sign-up) allowed per window, counted separately for each client IP and each email address, before 429. Only well-formed requests count, so a player who fumbles the password rules is not locked out; enough for a shared household or office IP.',
      source: { engine: 'AR-0028' },
    }),
    signUpRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the sign-up limit counts over.',
      source: { engine: 'AR-0028' },
    }),
    emailVerificationTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long an email verification link works, in real milliseconds (a day). Single use; asking for a new one replaces it.',
      source: { engine: 'AR-0029' },
    }),
    resendVerificationRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'Verification emails a signed-in account may ask for again (POST /api/auth/resend-verification) per window, before 429.',
      source: { engine: 'AR-0029' },
    }),
    resendVerificationRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the resend-verification limit counts over.',
      source: { engine: 'AR-0029' },
    }),
    deleteAccountRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Account deletion attempts (POST /api/me/delete, which checks the password) per account and per IP per window, before 429.',
      source: { engine: 'AR-0037' },
    }),
    deleteAccountRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the account deletion limit counts over.',
      source: { engine: 'AR-0037' },
    }),
    passwordResetTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long a password reset link works, in real milliseconds (an hour). Single use; asking again replaces it.',
      source: { engine: 'AR-0030' },
    }),
    requestResetRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Password reset requests (POST /api/auth/request-reset) allowed per window, counted separately for each client IP and each email address, before 429. Limits how many reset emails anyone can trigger.',
      source: { engine: 'AR-0030' },
    }),
    requestResetRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the reset-request limit counts over.',
      source: { engine: 'AR-0030' },
    }),
    displayNameMinLength: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description: 'The shortest display name allowed, in characters (after trimming).',
      source: { engine: 'AR-0035' },
    }),
    displayNameMaxLength: entry({
      schema: z.number().int().min(1).max(100),
      value: 32,
      unit: 'count',
      description:
        'The longest display name allowed, in characters. Stored accounts allow up to 100, so this can rise without a migration.',
      source: { engine: 'AR-0035' },
    }),
    displayNameChangeRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Display name changes (PATCH /api/me) an account may make per window, before 429. Limits churn and abuse; reading the profile is not limited by it.',
      source: { engine: 'AR-0035' },
    }),
    displayNameChangeRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'The window (real milliseconds) the display name change limit counts over (a day).',
      source: { engine: 'AR-0035' },
    }),
    insigniaChangeRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 30,
      unit: 'count',
      description:
        'Insignia saves (PUT and DELETE /api/me/insignia) an account may make per window, before 429. The builder saves only on Save, so this only stops scripted churn.',
      source: { engine: 'AR-0385' },
    }),
    insigniaChangeRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description:
        'The window (real milliseconds) the Insignia change limit counts over (an hour).',
      source: { engine: 'AR-0385' },
    }),
    viewRefreshInterval: entry({
      schema: z.number().int().min(5_000),
      value: 30_000,
      unit: 'realDuration',
      description:
        'How often the web app fetches a fresh Commander view while its tab is visible (real milliseconds). Two requests a minute sit far inside the general rate limit.',
      source: { engine: 'AR-0058' },
    }),
    viewRefreshMaxBackoff: entry({
      schema: z.number().int().min(30_000),
      value: 5 * 60_000,
      unit: 'realDuration',
      description:
        'The longest the web app waits between view fetches while they keep failing; the wait doubles from the refresh interval up to this (real milliseconds). A longer Retry-After wins.',
      source: { engine: 'AR-0058' },
    }),
    timerEndRefreshDelay: entry({
      schema: z.number().int().min(0).max(30_000),
      value: 1_500,
      unit: 'realDuration',
      description:
        'How long after a visible timer reaches zero the web app fetches a fresh view (real milliseconds): a moment for the request to arrive after the end time on the server.',
      source: { engine: 'AR-0058' },
    }),
    devRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'Local and test only: the deliberately low limit on GET /dev/rate-limit-check, so a 429 is easy to see (per IP, per default window).',
      source: { engine: 'AR-0022' },
    }),
  },
  lifecycle: {
    neglectGracePeriod: entry({
      schema: GameDurationSchema,
      value: gameYears(3),
      unit: 'gameDuration',
      description:
        'How long a Commander can be away before neglect decay starts (about 3 real days, 0013).',
      source: { question: 'Q117' },
    }),
  },
});

export type Tuning = typeof tuning;
