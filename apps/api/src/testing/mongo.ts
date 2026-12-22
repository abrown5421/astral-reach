// Real-database test support (AR-0015, AR-0016).
//
// The connection string comes from MONGODB_TEST_URI (CI sets it to its MongoDB service
// container), else MONGODB_URI, else the repo's `.env` (local runs against the Atlas development
// cluster, 0107). Database tests need one: without it they fail with a message saying how to set
// it, rather than quietly skipping.
//
// Each test file gets its own database, `astral-reach-test-<random>`, dropped afterward. Nothing
// here ever drops a database without that prefix.

import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TEST_DATABASE_PREFIX = 'astral-reach-test-';

const ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

export function testMongoUri(): string {
  if (process.env.MONGODB_TEST_URI) return process.env.MONGODB_TEST_URI;
  if (!process.env.MONGODB_URI && existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'API database tests need MongoDB: set MONGODB_URI in the repo .env (see .env.example) or MONGODB_TEST_URI.',
    );
  }
  return uri;
}

export function uniqueTestDatabaseName(): string {
  return `${TEST_DATABASE_PREFIX}${randomUUID().slice(0, 8)}`;
}

export function assertTestDatabase(name: string): void {
  if (!name.startsWith(TEST_DATABASE_PREFIX)) {
    throw new Error(`Refusing to drop "${name}": only ${TEST_DATABASE_PREFIX}* databases.`);
  }
}
