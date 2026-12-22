// The API's entry point (AR-0013): validate settings, connect the database client, listen, and
// shut down cleanly on SIGTERM (Render) or SIGINT (Ctrl+C locally).
//
// Locally, settings come from the repo's `.env` (`npm run api`); on Render, from its environment.

import { createApp } from './app.js';
import { createDatabaseConnection } from './database.js';
import { listen, shutdown } from './server.js';
import { loadSettings, SettingsError, type Settings } from './settings.js';

function readSettings(): Settings {
  try {
    return loadSettings(process.env);
  } catch (error) {
    if (error instanceof SettingsError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

async function main(): Promise<void> {
  const settings = readSettings();
  const database = createDatabaseConnection(settings.mongodbUri);
  const app = createApp({ settings, ping: database.ping });
  const server = await listen(app, settings.port);
  console.log(`API listening on port ${settings.port} (APP_ENV=${settings.appEnv}).`);

  let stopping = false;
  const stop = (signal: NodeJS.Signals) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal} received: shutting down.`);
    shutdown(server, () => database.close()).then(
      () => {
        console.log('Shutdown complete.');
        process.exit(0);
      },
      (error: unknown) => {
        console.error('Shutdown failed', error);
        process.exit(1);
      },
    );
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((error: unknown) => {
  console.error('The API failed to start', error);
  process.exit(1);
});
