// The API's entry point (AR-0013): validate settings, open the database and create its indexes
// (AR-0015), listen, and shut down cleanly on SIGTERM (Render) or SIGINT (Ctrl+C locally). If the
// database can't be reached at startup, the process exits and Render restarts it.
//
// Everything is logged as JSON lines on stdout (AR-0018). Locally, settings come from the repo's
// `.env` (`npm run api`); on Render, from its environment.

import { createInviteStore, INVITES } from './stores/invites.js';
import { createApp } from './app.js';
import { createServerClock, requestClockOffset } from './clock.js';
import { createDevClockStore, DEV_CLOCK } from './stores/dev-clock.js';
import { createDevScenarioStore, DEV_SCENARIOS } from './stores/dev-scenarios.js';
import { fileScenarioLibrary, REPO_SCENARIOS_DIR } from './dev/scenario-library.js';
import { collectionsFor, databaseNameFor, openDatabase } from './database/index.js';
import {
  createOutboxMailer,
  createUnconfiguredMailer,
  DEV_OUTBOX,
  usesDevOutbox,
} from './email/mailer.js';
import { createEmailTokenStore, EMAIL_TOKENS } from './stores/email-tokens.js';
import { createLogger, type Logger } from './logging/logger.js';
import { listen, shutdown } from './server.js';
import { ACCOUNTS, createAccountStore } from './stores/accounts.js';
import { createRefreshTokenStore, REFRESH_TOKENS } from './stores/refresh-tokens.js';
import { createGalaxyStore, GALAXIES } from './stores/galaxies.js';
import { createRateLimitStore, RATE_LIMITS } from './stores/rate-limits.js';
import { createTextStore, TEXTS } from './stores/texts.js';
import { loadSettings, SettingsError, type Settings } from './settings.js';

/** Before settings are read, log at info. */
const bootLogger = createLogger({ level: 'info' });

function readSettings(): Settings {
  try {
    return loadSettings(process.env);
  } catch (error) {
    if (error instanceof SettingsError) {
      bootLogger.error('Invalid API settings', { problems: error.problems });
      process.exit(1);
    }
    throw error;
  }
}

async function main(logger: Logger, settings: Settings): Promise<void> {
  const databaseName = settings.databaseName ?? databaseNameFor(settings.appEnv);
  const database = openDatabase({
    uri: settings.mongodbUri,
    appEnv: settings.appEnv,
    databaseName,
    logger,
  });
  try {
    await database.ping();
    await database.ensureIndexes(collectionsFor(settings.appEnv));
  } catch (error) {
    logger.error('Could not prepare the database (is MONGODB_URI reachable?)', { error });
    await database.close();
    process.exit(1);
  }
  logger.info('Database ready', { database: databaseName });
  if (settings.devTools) {
    logger.warn(
      'Dev tools are on (DEV_TOOLS): /api/dev routes and the dev Commander header work.',
      {
        appEnv: settings.appEnv,
      },
    );
  }
  // With dev tools on, the dev clock offset (AR-0040) is read once per request; staging and
  // production never have one, so the clock is real time there.
  const devClock = settings.devTools
    ? createDevClockStore(database.collection(DEV_CLOCK))
    : undefined;
  const serverNow = createServerClock({
    appEnv: settings.appEnv,
    ...(devClock === undefined ? {} : { offset: requestClockOffset }),
  });
  const galaxies = createGalaxyStore(database.collection(GALAXIES));
  const rateLimits = createRateLimitStore(database.collection(RATE_LIMITS));
  const accounts = createAccountStore(database.collection(ACCOUNTS));
  const refreshTokens = createRefreshTokenStore(database.collection(REFRESH_TOKENS));
  const emailTokens = createEmailTokenStore(database.collection(EMAIL_TOKENS));
  const texts = createTextStore(database.collection(TEXTS));
  const invites = createInviteStore(database.collection(INVITES));
  const devOutbox = usesDevOutbox(settings.appEnv) ? database.collection(DEV_OUTBOX) : undefined;
  const mailer =
    devOutbox === undefined
      ? createUnconfiguredMailer(logger)
      : createOutboxMailer(devOutbox, { logger, serverNow });
  const app = createApp({
    settings,
    ping: database.ping,
    serverNow,
    logger,
    galaxies,
    rateLimits,
    accounts,
    refreshTokens,
    emailTokens,
    mailer,
    texts,
    invites,
    ...(devOutbox === undefined ? {} : { devOutbox }),
    ...(devClock === undefined ? {} : { devClock }),
    ...(settings.devTools
      ? {
          scenarios: fileScenarioLibrary(REPO_SCENARIOS_DIR),
          devScenarios: createDevScenarioStore(database.collection(DEV_SCENARIOS)),
        }
      : {}),
  });
  const server = await listen(app, settings.port);
  logger.info('API listening', { port: settings.port, appEnv: settings.appEnv });

  let stopping = false;
  const stop = (signal: NodeJS.Signals) => {
    if (stopping) return;
    stopping = true;
    logger.info('Shutting down', { signal });
    shutdown(server, () => database.close()).then(
      () => {
        logger.info('Shutdown complete');
        process.exit(0);
      },
      (error: unknown) => {
        logger.error('Shutdown failed', { error });
        process.exit(1);
      },
    );
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

const settings = readSettings();
const logger = createLogger({ level: settings.logLevel });
main(logger, settings).catch((error: unknown) => {
  logger.error('The API failed to start', { error });
  process.exit(1);
});
