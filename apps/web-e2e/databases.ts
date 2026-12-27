// The suite's databases (AR-0062): each run gets a fresh `astral-reach-test-e2e-<random>`, dropped
// at the end. A run that stops early (a server that won't start) skips its teardown, so setup also
// drops any left by earlier runs. Nothing here touches a database without the e2e prefix.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

export const E2E_DATABASE_PREFIX = 'astral-reach-test-e2e-';
const ENV_FILE = fileURLToPath(new URL('../../.env', import.meta.url));

function mongoUri(): string | undefined {
  if (!process.env['MONGODB_TEST_URI'] && !process.env['MONGODB_URI'] && existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }
  return process.env['MONGODB_TEST_URI'] || process.env['MONGODB_URI'] || undefined;
}

/** Drops the e2e databases that `pick` selects from those present. */
export async function dropE2eDatabases(pick: (name: string) => boolean): Promise<string[]> {
  const uri = mongoUri();
  if (uri === undefined) return [];
  const client = new MongoClient(uri);
  try {
    const { databases } = await client.db().admin().listDatabases({ nameOnly: true });
    const names = databases
      .map((d) => d.name)
      .filter((name) => name.startsWith(E2E_DATABASE_PREFIX) && pick(name));
    for (const name of names) await client.db(name).dropDatabase();
    return names;
  } finally {
    await client.close();
  }
}
