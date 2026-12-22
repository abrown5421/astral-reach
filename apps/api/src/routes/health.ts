// Liveness and readiness (AR-0013). `/health` says the process is up and never touches the
// database, so Render's health check can't fail because of a slow cluster. `/ready` pings the
// database and is 200 only if that works.

import { Router } from 'express';
import { z } from 'zod';
import type { DatabasePing } from '../app.js';
import { requestContext } from '../http/request-context.js';

export const HealthResponseSchema = z.strictObject({ status: z.literal('ok') });
export const ReadyResponseSchema = z.strictObject({
  status: z.enum(['ready', 'not ready']),
  database: z.enum(['ok', 'unreachable']),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ReadyResponse = z.infer<typeof ReadyResponseSchema>;

export function healthRoutes(ping: DatabasePing) {
  const router = Router();

  router.get('/health', (_req, res) => {
    const body: HealthResponse = { status: 'ok' };
    res.json(body);
  });

  router.get('/ready', async (_req, res) => {
    try {
      await ping();
      const body: ReadyResponse = { status: 'ready', database: 'ok' };
      res.json(body);
    } catch (error) {
      requestContext(res).logger.warn('Readiness check failed: database ping', { error });
      const body: ReadyResponse = { status: 'not ready', database: 'unreachable' };
      res.status(503).json(body);
    }
  });

  return router;
}
