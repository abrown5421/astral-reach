// Dev-only routes (local and test; never mounted in staging or production, 0051).
//
// `GET /dev/rate-limit-check` sits behind a deliberately low limit (AR-0022) so a 429 and its
// `Retry-After` are easy to see in Postman.

import { Router, type RequestHandler } from 'express';

export function devRoutes(deps: { readonly checkLimit: RequestHandler }): Router {
  const router = Router();
  router.get('/dev/rate-limit-check', deps.checkLimit, (_req, res) => {
    res.json({ ok: true });
  });
  return router;
}
