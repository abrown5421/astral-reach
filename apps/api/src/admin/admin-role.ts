// Grants or removes the admin role (AR-0036), straight against the database named by the
// settings (.env locally). There's deliberately no endpoint for this.
//
//   npm run admin:role -- grant <accountId>
//   npm run admin:role -- remove <accountId>
//
// Works in every environment, production included: point MONGODB_URI and APP_ENV at it. The
// change applies on the account's next request; its access token needn't expire first.

import { AccountIdSchema } from '@astral-reach/sim';
import { openDatabase } from '../database/index.js';
import { createLogger } from '../logging/logger.js';
import { loadSettings } from '../settings.js';
import { ACCOUNTS, createAccountStore } from '../stores/accounts.js';
import { changeAdminRole, type RoleChange } from './roles.js';

const USAGE = 'Usage: npm run admin:role -- grant|remove <accountId>';

async function main(): Promise<void> {
  const [change, rawId] = process.argv.slice(2);
  if ((change !== 'grant' && change !== 'remove') || rawId === undefined) throw new Error(USAGE);
  const accountId = AccountIdSchema.parse(rawId);
  const settings = loadSettings(process.env);
  const logger = createLogger({ level: 'info' });
  const database = openDatabase({ uri: settings.mongodbUri, appEnv: settings.appEnv, logger });
  try {
    const accounts = createAccountStore(database.collection(ACCOUNTS));
    const result = await changeAdminRole(accounts, accountId, change as RoleChange);
    if (!result.ok) throw new Error(`No account ${accountId} in ${settings.appEnv}.`);
    logger.info('admin-role', {
      accountId,
      change,
      changed: result.changed,
      roles: result.account.roles,
      appEnv: settings.appEnv,
    });
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
