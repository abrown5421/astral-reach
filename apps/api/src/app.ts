// The Express app factory (AR-0013). `createApp(deps)` builds the app from its dependencies and
// starts nothing, so tests can run it with stubs; `main.ts` wires the real ones and listens.
//
// The API is stateless (architecture rule 4): nothing here keeps game state between requests or
// runs background work. Everything a request needs is loaded, used and saved within it.

import express, { type Express } from 'express';
import { tuning } from '@astral-reach/sim';
import type { ServerNow } from './clock.js';
import { cors } from './http/cors.js';
import { errorHandler, notFound } from './http/errors.js';
import { securityHeaders } from './http/security-headers.js';
import { healthRoutes } from './routes/health.js';
import type { Settings } from './settings.js';

/** Resolves if the database answers a ping; rejects otherwise. */
export type DatabasePing = () => Promise<void>;

export type Log = (message: string, error: unknown) => void;

export interface AppDeps {
  readonly settings: Settings;
  readonly ping: DatabasePing;
  /** The server clock (AR-0014): the only source of "now" for requests. */
  readonly serverNow: ServerNow;
  /** Where unexpected errors are reported. Defaults to `console.error`. */
  readonly log?: Log;
}

export function createApp(deps: AppDeps): Express {
  const { settings, ping } = deps;
  const log: Log = deps.log ?? ((message, error) => console.error(message, error));

  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('trust proxy', settings.appEnv === 'staging' || settings.appEnv === 'production');

  app.use(securityHeaders(settings.appEnv));
  app.use(cors(settings.webOrigin));
  app.use(express.json({ limit: tuning.engine.maxRequestBodyBytes.value }));

  app.use(healthRoutes(ping, log));

  app.use(notFound);
  app.use(errorHandler(log));
  return app;
}
