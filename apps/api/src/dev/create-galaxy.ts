// Dev helper (AR-0020): creates a galaxy in the local database with two Commanders, so commands
// can be walked in Postman before galaxy creation (E09) and sign-in (E03) exist. Each Commander
// also gets a dev Player Account linked to it (AR-0025; flagged `dev` since AR-0043, which resets it
// on every run); `POST /api/dev/token` issues a token for one.
//
//   npm run dev:galaxy            → the galaxy named "dev"
//   npm run dev:galaxy -- my-test → a galaxy seeded from "my-test"
//
// Running it again with the same name finds the existing galaxy. Refused outside local and test,
// like every dev tool (0051). E04's scenarios replace this.

import { createGalaxyState, CURRENT_GENERATOR_VERSION, rootSeed } from '@astral-reach/sim';
import { createServerClock } from '../clock.js';
import { openDatabase, collectionsFor, databaseNameFor } from '../database/index.js';
import { createLogger } from '../logging/logger.js';
import { loadSettings } from '../settings.js';
import { ACCOUNTS, createAccountStore } from '../stores/accounts.js';
import { ensureDevAccount } from './dev-accounts.js';
import { createGalaxyStore, GALAXIES } from '../stores/galaxies.js';

export const DEV_COMMANDERS = ['commander-a', 'commander-b'] as const;

async function main(): Promise<void> {
  const settings = loadSettings(process.env);
  if (!settings.devTools) {
    throw new Error(`dev:galaxy needs dev tools (APP_ENV is ${settings.appEnv}, DEV_TOOLS off).`);
  }
  const name = process.argv[2] ?? 'dev';
  const logger = createLogger({ level: 'warn' });
  const database = openDatabase({ uri: settings.mongodbUri, appEnv: settings.appEnv, logger });
  try {
    await database.ensureIndexes(collectionsFor(settings.appEnv));
    const galaxies = createGalaxyStore(database.collection(GALAXIES));
    const accounts = createAccountStore(database.collection(ACCOUNTS));
    const now = createServerClock({ appEnv: settings.appEnv })();
    const state = {
      ...createGalaxyState(rootSeed(name), CURRENT_GENERATOR_VERSION, now),
      commanders: Object.fromEntries(DEV_COMMANDERS.map((id) => [id, { id, joinedAt: now }])),
    };
    const created = await galaxies.create(state);
    const existing = created.ok ? created : await galaxies.load(state.galaxyId);
    if (!existing.ok)
      throw new Error(`Could not create or load the galaxy: ${existing.error.code}`);
    const devAccounts: Record<string, string> = {};
    for (const commanderId of Object.keys(existing.state.commanders)) {
      const account = await ensureDevAccount(accounts, {
        galaxyId: existing.state.galaxyId,
        commanderId,
        displayName: `Dev ${commanderId}`,
        now,
        termsVersion: settings.termsVersion,
      });
      devAccounts[commanderId] = account.accountId;
    }
    process.stdout.write(
      `${JSON.stringify(
        {
          galaxyId: existing.state.galaxyId,
          name,
          created: created.ok,
          database: databaseNameFor(settings.appEnv),
          commanders: Object.keys(existing.state.commanders),
          accounts: devAccounts,
          stateVersion: existing.state.stateVersion,
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
