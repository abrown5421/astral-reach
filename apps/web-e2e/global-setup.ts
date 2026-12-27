import { dropE2eDatabases } from './databases';

/** Drops databases left by earlier runs that stopped before their teardown. */
export default async function globalSetup(): Promise<void> {
  const current = process.env['E2E_DATABASE'];
  await dropE2eDatabases((name) => name !== current);
}
