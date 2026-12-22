// Security headers on every response (AR-0013), written in-house instead of a header package.
// The API only serves JSON, so the content security policy allows nothing to load or frame it.

import type { RequestHandler } from 'express';
import type { AppEnv } from '../settings.js';

export const CONTENT_SECURITY_POLICY =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** Two years, the usual preload value. Only sent outside local and test, which run on plain HTTP. */
export const STRICT_TRANSPORT_SECURITY = 'max-age=63072000; includeSubDomains';

export function securityHeaders(appEnv: AppEnv): RequestHandler {
  const useHsts = appEnv !== 'local' && appEnv !== 'test';
  return (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    if (useHsts) res.setHeader('Strict-Transport-Security', STRICT_TRANSPORT_SECURITY);
    next();
  };
}
