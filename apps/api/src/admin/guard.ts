// The admin guard (AR-0036). Admin tools exist in production, unlike dev tools (0051), so they
// are built as carefully as player endpoints: `requireAdmin` runs after `authenticate` and lets
// through only a signed-in account whose stored roles include `admin`. The access token carries
// the roles too, but the guard reads the account loaded for this request, so removing the role
// takes effect on the next request rather than when the token expires. Dev callers
// (`X-Dev-Commander`) are never admins.
//
// Every request it lets through is logged as `admin-action` with the admin's account ID.

import type { RequestHandler } from 'express';
import { callerOf } from '../auth/authenticate.js';
import { ApiError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';

export const requireAdmin: RequestHandler = (req, res, next) => {
  const caller = callerOf(res);
  if (caller.kind !== 'account' || !caller.account.roles.includes('admin')) {
    throw new ApiError('NOT_ALLOWED', 'This needs the admin role.');
  }
  requestContext(res).logger.info('admin-action', {
    accountId: caller.account.accountId,
    method: req.method,
    path: req.baseUrl + req.path,
  });
  next();
};
