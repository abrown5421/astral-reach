// Per-request context (AR-0018): every request gets an ID, returned in the X-Request-Id header and
// included in its log lines and error responses, plus a logger bound to that ID. When the response
// finishes, one access log line records the method, path, status and duration.
//
// When X-Forwarded-For is present, the line also records how many entries it had
// (`forwardedEntries`), never the addresses. On Render that count shows how many proxies sit in
// front of the API, which is what TRUST_PROXY_HOPS must match (AR-0023).
//
// The context lives on `res.locals` for the length of the request only (architecture rule 4).

import { randomUUID } from 'node:crypto';
import { REQUEST_ID_HEADER } from '@astral-reach/sim';
import type { RequestHandler, Response } from 'express';
import { readSystemClock } from '../clock.js';
import type { Logger } from '../logging/logger.js';

export interface RequestContext {
  readonly requestId: string;
  readonly logger: Logger;
}

const CONTEXT = Symbol('requestContext');

/** The current request's context. Set by `requestContextMiddleware`, which runs first. */
export function requestContext(res: Response): RequestContext {
  const context = (res.locals as Record<symbol, RequestContext | undefined>)[CONTEXT];
  if (context === undefined) {
    throw new Error('No request context: requestContextMiddleware must run first.');
  }
  return context;
}

export function requestContextMiddleware(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const requestId = randomUUID();
    const context: RequestContext = { requestId, logger: logger.child({ requestId }) };
    (res.locals as Record<symbol, RequestContext>)[CONTEXT] = context;
    res.setHeader(REQUEST_ID_HEADER, requestId);

    // Real time for durations (logs use the system clock, not the dev clock).
    const started = readSystemClock();
    const forwarded = req.get('x-forwarded-for');
    const forwardedEntries =
      forwarded === undefined ? undefined : forwarded.split(',').filter((s) => s.trim()).length;
    res.on('finish', () => {
      // `req.path` has no query string, so tokens in a URL never reach the log.
      context.logger.info('request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: readSystemClock() - started,
        ...(forwardedEntries === undefined ? {} : { forwardedEntries }),
      });
    });
    next();
  };
}
