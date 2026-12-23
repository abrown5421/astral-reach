// The Express app factory (AR-0013). `createApp(deps)` builds the app from its dependencies and
// starts nothing, so tests can run it with stubs; `main.ts` wires the real ones and listens.
//
// The API is stateless (architecture rule 4): nothing here keeps game state between requests or
// runs background work. Everything a request needs is loaded, used and saved within it.

import express, { type Express } from 'express';
import { tuning, type GalaxyState } from '@astral-reach/sim';
import type { ServerNow } from './clock.js';
import { cors } from './http/cors.js';
import { errorHandler, notFound } from './http/errors.js';
import { requestContextMiddleware } from './http/request-context.js';
import { securityHeaders } from './http/security-headers.js';
import type { Logger } from './logging/logger.js';
import { gameRulesFor, type GameRules } from './game/rules.js';
import { commandRoutes } from './routes/commands.js';
import { viewRoutes } from './routes/views.js';
import { healthRoutes } from './routes/health.js';
import type { GalaxyStore } from './stores/galaxies.js';
import type { Settings } from './settings.js';

/** Resolves if the database answers a ping; rejects otherwise. */
export type DatabasePing = () => Promise<void>;

export interface AppDeps {
  readonly settings: Settings;
  readonly ping: DatabasePing;
  /** The server clock (AR-0014): the only source of "now" for requests. */
  readonly serverNow: ServerNow;
  /** The JSON logger (AR-0018); each request logs through a child bound to its request ID. */
  readonly logger: Logger;
  /** The galaxy store (AR-0017). */
  readonly galaxies: GalaxyStore<GalaxyState>;
  /** The registered game rules; defaults to the rules for `settings.appEnv`. */
  readonly rules?: GameRules;
}

export function createApp(deps: AppDeps): Express {
  const { settings, ping, logger, galaxies, serverNow } = deps;
  const rules = deps.rules ?? gameRulesFor(settings.appEnv);

  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('trust proxy', settings.appEnv === 'staging' || settings.appEnv === 'production');

  // First, so every response (even a refused one) carries a request ID and is logged.
  app.use(requestContextMiddleware(logger));
  app.use(securityHeaders(settings.appEnv));
  app.use(cors(settings.webOrigin));
  app.use(express.json({ limit: tuning.engine.maxRequestBodyBytes.value }));

  app.use(healthRoutes(ping));
  app.use(commandRoutes({ appEnv: settings.appEnv, galaxies, rules, serverNow }));
  app.use(viewRoutes({ appEnv: settings.appEnv, galaxies, rules, serverNow }));

  app.use(notFound);
  app.use(errorHandler(settings.appEnv));
  return app;
}
