// Admin routes (AR-0036). For now only a ping that shows the guard works; the admin area and its
// tools (the Moderation Queue, …) come in E25. Every route here sits behind `requireAccount` and
// `requireAdmin`.

import { Router, type RequestHandler } from 'express';
import { requireAdmin } from '../admin/guard.js';
import { callerOf } from '../auth/authenticate.js';

export interface AdminDeps {
  readonly requireAccount: RequestHandler;
}

export function adminRoutes(deps: AdminDeps): Router {
  const router = Router();
  router.use('/api/admin', deps.requireAccount, requireAdmin);

  router.get('/api/admin/ping', (_req, res) => {
    const caller = callerOf(res);
    res.json({ ok: true, accountId: caller.kind === 'account' ? caller.account.accountId : null });
  });

  return router;
}
