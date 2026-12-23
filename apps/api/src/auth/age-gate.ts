// The age gate and Terms step (AR-0027, 0053). Every new account, whatever the sign-in method,
// passes it before it's created:
//
// - The client sends a date of birth; the age is computed here from `serverNow()`, and only the
//   result ("adult", and when) is kept. The date is never stored or logged.
// - Nothing in the request, the response or the error says what age is required.
// - Refused: the browser gets a long-lived, httpOnly marker cookie, and every later sign-up from
//   it is refused the same way, so a different date doesn't get through.
// - The same step records acceptance of the current Terms version (the TERMS_VERSION setting).
//
// This is the light check 0053 intends, not identity verification.

import { AgeGateSchema, type AgeGate } from '@astral-reach/sim';
import type { Request, Response } from 'express';
import type { ServerNow } from '../clock.js';
import { parseCookies, serializeCookie } from '../http/cookies.js';
import { ApiError, validationError } from '../http/errors.js';
import type { PlayerAccount } from '../stores/accounts.js';

/** The canon minimum age (0053). Never sent to the client. */
const ADULT_AGE = 18;
/** The latest time zone (UTC+14): a player counts as having had a birthday once anyone has. */
const LATEST_ZONE_MS = 14 * 60 * 60 * 1000;

export const AGE_REFUSED_COOKIE = 'ar_age_refused';
/** 400 days, the longest lifetime browsers keep a cookie for. */
const AGE_REFUSED_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** What an account records from the step: the age result and the Terms acceptance. */
export type AgeGateResult = Pick<PlayerAccount, 'ageCheck' | 'terms'>;

export interface AgeGateDeps {
  readonly serverNow: ServerNow;
  /** The current Terms version (settings). */
  readonly termsVersion: string;
}

/** Whether someone born on `dateOfBirth` (YYYY-MM-DD) is an adult at `now`. */
export function isAdult(dateOfBirth: string, now: number): boolean {
  const [year = 0, month = 0, day = 0] = dateOfBirth.split('-').map(Number);
  const today = new Date(now + LATEST_ZONE_MS);
  const [y, m, d] = [today.getUTCFullYear(), today.getUTCMonth() + 1, today.getUTCDate()];
  const hadBirthday = m > month || (m === month && d >= day);
  return y - year - (hadBirthday ? 0 : 1) >= ADULT_AGE;
}

/** Whether a date of birth is after today everywhere on Earth. */
function inFuture(dateOfBirth: string, now: number): boolean {
  return dateOfBirth > new Date(now + LATEST_ZONE_MS).toISOString().slice(0, 10);
}

/** The refusal: the same for an under-age date and for a marked browser, and says no age. */
function refuse(req: Request, res: Response): never {
  res.append(
    'Set-Cookie',
    serializeCookie(AGE_REFUSED_COOKIE, '1', {
      // Every sign-up route, including the Google and Discord callbacks (AR-0031, AR-0032).
      path: '/',
      maxAgeSeconds: AGE_REFUSED_MAX_AGE_SECONDS,
      httpOnly: true,
      secure: req.secure,
      // Lax, so the OAuth callbacks (a top-level navigation from another site) still carry it.
      sameSite: 'Lax',
    }),
  );
  throw new ApiError('NOT_ALLOWED', "We can't create an account for you.", {
    reason: 'AGE_GATE',
  });
}

/** Whether this browser was refused before. */
export function ageRefused(req: Request): boolean {
  return parseCookies(req.get('cookie'))[AGE_REFUSED_COOKIE] !== undefined;
}

/**
 * Runs the step on a sign-up's age-gate fields, before any account is created. Returns what the
 * account records, or throws: 400 for a malformed date or missing acceptance, 409 `TERMS_OUTDATED`
 * if the Terms changed since the page loaded, and 403 `AGE_GATE` (marking the browser) otherwise.
 */
export function passAgeGate(
  req: Request,
  res: Response,
  input: unknown,
  deps: AgeGateDeps,
): AgeGateResult {
  if (ageRefused(req)) refuse(req, res);
  const parsed = AgeGateSchema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error);
  const gate: AgeGate = parsed.data;
  const now = deps.serverNow();
  if (inFuture(gate.dateOfBirth, now)) {
    throw new ApiError('VALIDATION', 'The request is invalid.', {
      issues: [{ path: 'dateOfBirth', message: 'Enter a real date.' }],
    });
  }
  if (gate.termsVersion !== deps.termsVersion) throw termsOutdated();
  if (!isAdult(gate.dateOfBirth, now)) refuse(req, res);
  return {
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: deps.termsVersion, acceptedAt: now },
  };
}

/** The Terms changed since the client loaded them: reload them and accept again. */
export function termsOutdated(): ApiError {
  return new ApiError(
    'CONFLICT',
    'The Terms of Service have changed. Read and accept them again.',
    {
      reason: 'TERMS_OUTDATED',
    },
  );
}

/** Whether an account must accept the current Terms again (a newer version since it last did). */
export function mustAcceptTerms(account: PlayerAccount, termsVersion: string): boolean {
  return account.terms.version !== termsVersion;
}
