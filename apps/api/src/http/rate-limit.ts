// The rate limiter (AR-0022): a named limit with a window and a maximum, keyed by client IP, by
// account, by the email address a sign-in or sign-up names (AR-0028), or several. Counters live in MongoDB (stores/rate-limits.ts), so every instance shares
// them and the API keeps nothing in memory (architecture rule 4).
//
// Windows are fixed: a request counts against the window containing server time. Over the limit
// in any scope, the request gets 429 RATE_LIMITED with `Retry-After` (whole seconds until the
// window ends). Sign-up and sign-in (AR-0028) define their own limits with this; chat (E25) will.
//
// The client IP is `req.ip`, which Express reads from X-Forwarded-For only as far as the app's
// `trust proxy` hop count allows (the TRUST_PROXY_HOPS setting), so clients can't spoof it.

import { createHash } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import type { ServerNow } from '../clock.js';
import type { RateLimitScope, RateLimitStore } from '../stores/rate-limits.js';
import { normalizeEmail } from '../stores/accounts.js';
import { ApiError } from './errors.js';
import { requestContext } from './request-context.js';

export interface RateLimit {
  /** Lowercase kebab case; part of each counter's key. */
  readonly name: string;
  readonly windowMs: number;
  readonly max: number;
  /** Which subjects are counted. Each has its own counter, and any of them can refuse. */
  readonly by: readonly RateLimitScope[];
}

const LIMIT_NAME = /^[a-z][a-z0-9-]*$/;

export function defineRateLimit(limit: RateLimit): RateLimit {
  if (!LIMIT_NAME.test(limit.name)) {
    throw new Error(`Rate limit name "${limit.name}" must be lowercase kebab case.`);
  }
  if (!Number.isSafeInteger(limit.windowMs) || limit.windowMs < 1000) {
    throw new Error(`Rate limit "${limit.name}" needs a window of at least 1000 ms.`);
  }
  if (!Number.isSafeInteger(limit.max) || limit.max < 1) {
    throw new Error(`Rate limit "${limit.name}" needs a maximum of at least 1.`);
  }
  if (limit.by.length === 0 || new Set(limit.by).size !== limit.by.length) {
    throw new Error(
      `Rate limit "${limit.name}" must count by ip, account or email, each at most once.`,
    );
  }
  return Object.freeze({ ...limit, by: Object.freeze([...limit.by]) });
}

/** Finds the signed-in account for a request, if any (E03 supplies it). */
export type AccountOf = (req: Request, res: Response) => string | undefined;

export interface RateLimiterDeps {
  readonly store: RateLimitStore;
  readonly serverNow: ServerNow;
  /** Without it (until E03) the account scope counts nothing. */
  readonly accountOf?: AccountOf;
}

/** The email address in a JSON body (`email`), normalized as accounts store it. */
function emailOf(req: Request): string | undefined {
  const body: unknown = req.body;
  if (typeof body !== 'object' || body === null || !('email' in body)) return undefined;
  return typeof body.email === 'string' ? normalizeEmail(body.email) : undefined;
}

/** One-way hash, so counters never store a raw IP, account ID or email. */
function subjectHash(scope: RateLimitScope, value: string): string {
  return createHash('sha256').update(`${scope}:${value}`).digest('hex').slice(0, 32);
}

export function rateLimit(limit: RateLimit, deps: RateLimiterDeps): RequestHandler {
  const { store, serverNow, accountOf } = deps;
  return async (req, res, next) => {
    const now = serverNow();
    const windowStart = now - (now % limit.windowMs);
    const windowEnd = windowStart + limit.windowMs;

    const subjects: { scope: RateLimitScope; value: string }[] = [];
    for (const scope of limit.by) {
      const value =
        scope === 'ip' ? req.ip : scope === 'email' ? emailOf(req) : accountOf?.(req, res);
      if (value !== undefined && value !== '') subjects.push({ scope, value });
    }

    const counts = await Promise.all(
      subjects.map(({ scope, value }) =>
        store.hit({
          limit: limit.name,
          scope,
          subject: subjectHash(scope, value),
          windowStart,
          windowEnd,
        }),
      ),
    );
    const over = subjects.filter((_, i) => (counts[i] ?? 0) > limit.max).map((s) => s.scope);
    if (over.length === 0) {
      next();
      return;
    }

    const retryAfterSeconds = Math.max(1, Math.ceil((windowEnd - now) / 1000));
    res.set('Retry-After', String(retryAfterSeconds));
    // No IP, account ID or email in the log: the limit and scope are enough to spot abuse patterns.
    requestContext(res).logger.warn('rate-limited', { limit: limit.name, scopes: over });
    throw new ApiError('RATE_LIMITED', 'Too many requests. Try again shortly.', {
      limit: limit.name,
      retryAfterSeconds,
    });
  };
}
