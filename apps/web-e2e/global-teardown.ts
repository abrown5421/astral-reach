import { dropE2eDatabases } from './databases';

/** Drops this run's database. */
export default async function globalTeardown(): Promise<void> {
  const current = process.env['E2E_DATABASE'];
  await dropE2eDatabases((name) => name === current);
}
