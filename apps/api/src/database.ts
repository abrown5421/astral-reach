// The process's one MongoDB client (AR-0013). AR-0015 builds the database layer (typed
// collections, indexes, per-environment database names) on top of this.
//
// The client connects lazily, so the server starts even if the cluster is briefly unreachable;
// `/ready` reports that until the ping succeeds.

import { MongoClient } from 'mongodb';
import type { DatabasePing } from './app.js';

/** How long a ping waits to find a server before giving up, so `/ready` answers promptly. */
export const SERVER_SELECTION_TIMEOUT_MS = 5000;

export interface DatabaseConnection {
  readonly client: MongoClient;
  readonly ping: DatabasePing;
  close(): Promise<void>;
}

export function createDatabaseConnection(uri: string): DatabaseConnection {
  const client = new MongoClient(uri, {
    appName: 'astral-reach-api',
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });
  return {
    client,
    ping: async () => {
      await client.db('admin').command({ ping: 1 });
    },
    close: () => client.close(),
  };
}
