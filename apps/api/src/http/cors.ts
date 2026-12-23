// CORS (AR-0013), written in-house. Only the web origin may call the API from a browser, with
// credentials (the refresh cookie arrives in E03). A request that carries any other Origin is
// refused outright with 403, which also blocks cross-site form posts. Requests with no Origin
// (Postman, curl, health checks) pass through.

import type { RequestHandler } from 'express';
import { sendError } from './errors.js';

export const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export const ALLOWED_HEADERS = [
  'content-type',
  'authorization',
  'x-requested-with',
  'x-dev-commander',
] as const;

/** How long browsers may cache a preflight answer, in seconds. */
export const PREFLIGHT_MAX_AGE_SECONDS = 600;

export function cors(webOrigin: string): RequestHandler {
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.headers.origin;
    if (origin === undefined) {
      next();
      return;
    }
    if (origin !== webOrigin) {
      sendError(res, 'ORIGIN_NOT_ALLOWED', 'Requests from this origin are not allowed.');
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', webOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');

    const isPreflight = req.method === 'OPTIONS' && req.headers['access-control-request-method'];
    if (!isPreflight) {
      next();
      return;
    }
    res.vary('Access-Control-Request-Method');
    res.vary('Access-Control-Request-Headers');
    res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS.join(', '));
    res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS.join(', '));
    res.setHeader('Access-Control-Max-Age', String(PREFLIGHT_MAX_AGE_SECONDS));
    res.status(204).end();
  };
}
