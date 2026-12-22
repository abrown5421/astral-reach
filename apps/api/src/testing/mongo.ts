// Real-database test support (AR-0015). AR-0016 grows this into the full API test harness.
//
// The connection string comes from MONGODB_TEST_URI, else MONGODB_URI, else the repo's `.env`
// (local runs against the Atlas development cluster, 0107). When none is set, as in CI until
// AR-0016 adds a MongoDB service container, database tests are skipped.
//
// Each test file gets its own database, `astral-reach-test-<random>`, dropped afterward. Nothing
// here ever drops a database without that prefix.

import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TEST_DATABASE_PREFIX = 'astral-reach-test-';

const ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

export function testMongoUri(): string | undefined {
  if (process.env.MONGODB_TEST_URI) return process.env.MONGODB_TEST_URI;
  if (!process.env.MONGODB_URI && existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  return process.env.MONGODB_URI || undefined;
}

export function uniqueTestDatabaseName(): string {
  return `${TEST_DATABASE_PREFIX}${randomUUID().slice(0, 8)}`;
}

export function assertTestDatabase(name: string): void {
  if (!name.startsWith(TEST_DATABASE_PREFIX)) {
    throw new Error(`Refusing to drop "${name}": only ${TEST_DATABASE_PREFIX}* databases.`);
  }
}
