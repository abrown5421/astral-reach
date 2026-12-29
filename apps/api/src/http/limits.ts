// The API's named rate limits (AR-0022). Numbers come from the tuning registry; sign-in (E03)
// and chat (E25, Q113) add their own here.

import { tuning } from '@astral-reach/sim';
import { defineRateLimit } from './rate-limit.js';

/** The general limit on the command and read paths. Per IP until accounts exist (E03). */
export const DEFAULT_LIMIT = defineRateLimit({
  name: 'default',
  windowMs: tuning.engine.defaultRateLimitWindow.value,
  max: tuning.engine.defaultRateLimitMax.value,
  by: ['ip'],
});

/** Sign-in attempts, per IP and per email (AR-0028): slows password guessing. */
export const SIGN_IN_LIMIT = defineRateLimit({
  name: 'sign-in',
  windowMs: tuning.engine.signInRateLimitWindow.value,
  max: tuning.engine.signInRateLimitMax.value,
  by: ['ip', 'email'],
});

/** Sign-ups, per IP and per email (AR-0028). */
export const SIGN_UP_LIMIT = defineRateLimit({
  name: 'sign-up',
  windowMs: tuning.engine.signUpRateLimitWindow.value,
  max: tuning.engine.signUpRateLimitMax.value,
  by: ['ip', 'email'],
});

/** Asking for another verification email, per account (AR-0029). */
export const RESEND_VERIFICATION_LIMIT = defineRateLimit({
  name: 'resend-verification',
  windowMs: tuning.engine.resendVerificationRateLimitWindow.value,
  max: tuning.engine.resendVerificationRateLimitMax.value,
  by: ['account'],
});

/** Password reset requests, per IP and per email (AR-0030). */
export const REQUEST_RESET_LIMIT = defineRateLimit({
  name: 'request-reset',
  windowMs: tuning.engine.requestResetRateLimitWindow.value,
  max: tuning.engine.requestResetRateLimitMax.value,
  by: ['ip', 'email'],
});

/** Display name changes, per account (AR-0035). */
export const DISPLAY_NAME_CHANGE_LIMIT = defineRateLimit({
  name: 'display-name-change',
  windowMs: tuning.engine.displayNameChangeRateLimitWindow.value,
  max: tuning.engine.displayNameChangeRateLimitMax.value,
  by: ['account'],
});

/** Insignia saves, per account (AR-0385). */
export const INSIGNIA_CHANGE_LIMIT = defineRateLimit({
  name: 'insignia-change',
  windowMs: tuning.engine.insigniaChangeRateLimitWindow.value,
  max: tuning.engine.insigniaChangeRateLimitMax.value,
  by: ['account'],
});

/** Local and test only: a low limit to see a 429 by hand (GET /dev/rate-limit-check). */
export const DEV_CHECK_LIMIT = defineRateLimit({
  name: 'dev-check',
  windowMs: tuning.engine.defaultRateLimitWindow.value,
  max: tuning.engine.devRateLimitMax.value,
  by: ['ip'],
});

/** Account deletion, which checks the password: per account and per IP (AR-0037). */
export const DELETE_ACCOUNT_LIMIT = defineRateLimit({
  name: 'delete-account',
  windowMs: tuning.engine.deleteAccountRateLimitWindow.value,
  max: tuning.engine.deleteAccountRateLimitMax.value,
  by: ['ip', 'account'],
});

/**
 * Adding or changing the password while signed in, which checks the current one (AR-0033): the
 * sign-in numbers, per IP and per account.
 */
/** Beginning expeditions (AR-0093) and joining by code (AR-0095): per account (Q117). */
export const JOIN_LIMIT = defineRateLimit({
  name: 'join',
  windowMs: tuning.lifecycle.joinRateLimitWindow.value,
  max: tuning.lifecycle.joinRateLimitMax.value,
  by: ['account'],
});

/**
 * Invite code attempts (AR-0095), per IP on top of the per-account join limit, so guessing codes
 * across many accounts stays hopeless (Q117).
 */
export const INVITE_ATTEMPT_LIMIT = defineRateLimit({
  name: 'invite-attempt',
  windowMs: tuning.lifecycle.joinRateLimitWindow.value,
  max: tuning.lifecycle.inviteAttemptMax.value,
  by: ['ip'],
});

export const PASSWORD_CHANGE_LIMIT = defineRateLimit({
  name: 'password-change',
  windowMs: tuning.engine.signInRateLimitWindow.value,
  max: tuning.engine.signInRateLimitMax.value,
  by: ['ip', 'account'],
});
