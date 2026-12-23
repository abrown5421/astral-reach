// Admin routes (AR-0036). Every route here sits behind `requireAccount` and `requireAdmin`; the
// admin area and its other tools (the Moderation Queue, …) come in E25.
//
// - GET /api/admin/ping: shows the guard works.
// - POST /api/admin/accounts/:accountId/close (AR-0037): closes an account the way a player's
//   deletion does (for a confirmed underage report, or a ban), with the reason recorded and the
//   admin's account ID kept as who closed it.

import {
  AccountIdSchema,
  CloseAccountRequestSchema,
  type AccountClosedResponse,
} from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { closeAccount, type CloseAccountDeps } from '../accounts/close-account.js';
import { requireAdmin } from '../admin/guard.js';
import { callerOf } from '../auth/authenticate.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';

export interface AdminDeps extends CloseAccountDeps {
  readonly requireAccount: RequestHandler;
}

export function adminRoutes(deps: AdminDeps): Router {
  const router = Router();
  router.use('/api/admin', deps.requireAccount, requireAdmin);

  router.get('/api/admin/ping', (_req, res) => {
    const caller = callerOf(res);
    res.json({ ok: true, accountId: caller.kind === 'account' ? caller.account.accountId : null });
  });

  router.post('/api/admin/accounts/:accountId/close', async (req, res) => {
    const id = AccountIdSchema.safeParse(req.params['accountId']);
    if (!id.success) throw validationError(id.error, 'Not an account ID.');
    const body = CloseAccountRequestSchema.safeParse(req.body ?? {});
    if (!body.success) throw validationError(body.error);
    const caller = callerOf(res);
    if (caller.kind !== 'account') throw new ApiError('NOT_ALLOWED', 'This needs the admin role.');
    if (id.data === caller.account.accountId) {
      throw new ApiError('NOT_ALLOWED', 'Close your own account through POST /api/me/delete.', {
        reason: 'OWN_ACCOUNT',
      });
    }
    const { reason, note } = body.data;
    const closed = await closeAccount(deps, requestContext(res).logger, id.data, {
      reason,
      by: caller.account.accountId,
      ...(note === undefined ? {} : { note }),
    });
    const response: AccountClosedResponse = {
      accountId: id.data,
      status: 'closed',
      final: true,
      ownerlessCommanders: closed.ownerlessCommanders,
    };
    res.json(response);
  });

  return router;
}
