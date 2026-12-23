// The process's one MongoDB client and its database (AR-0013, AR-0015). Created at startup and
// closed on shutdown. Each APP_ENV uses its own database on the cluster (0107), so local, test,
// staging and production never share data.

import { MongoClient, type Db } from 'mongodb';
import type { DatabasePing } from '../app.js';
import type { Logger } from '../logging/logger.js';
import type { AppEnv } from '../settings.js';
import {
  typedCollection,
  type AnyCollectionDefinition,
  type CollectionDefinition,
  type DocumentSchema,
  type TypedCollection,
} from './collection.js';
import type { z } from 'zod';

/** How long an operation waits to find a server before giving up, so `/ready` answers promptly. */
export const SERVER_SELECTION_TIMEOUT_MS = 5000;

/** The database each environment uses (0107). */
export function databaseNameFor(appEnv: AppEnv): string {
  return `astral-reach-${appEnv}`;
}

export interface Database {
  readonly client: MongoClient;
  readonly db: Db;
  readonly ping: DatabasePing;
  collection<S extends DocumentSchema>(
    definition: CollectionDefinition<S>,
  ): TypedCollection<z.output<S>>;
  /** Creates every declared index. Safe to run on every startup: existing indexes are kept. */
  ensureIndexes(definitions: readonly AnyCollectionDefinition[]): Promise<void>;
  close(): Promise<void>;
}

export interface DatabaseOptions {
  readonly uri: string;
  readonly appEnv: AppEnv;
  /** Overrides the per-environment name; test runs use unique throwaway names (AR-0016). */
  readonly databaseName?: string;
  readonly logger: Logger;
}

export function openDatabase(options: DatabaseOptions): Database {
  const client = new MongoClient(options.uri, {
    appName: 'astral-reach-api',
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });
  const db = client.db(options.databaseName ?? databaseNameFor(options.appEnv));
  return {
    client,
    db,
    ping: async () => {
      await db.command({ ping: 1 });
    },
    collection: (definition) =>
      typedCollection(db.collection(definition.name), definition, options.logger),
    ensureIndexes: async (definitions) => {
      for (const definition of definitions) {
        if (definition.indexes.length === 0) continue;
        await db.collection(definition.name).createIndexes(
          definition.indexes.map((index) => ({
            name: index.name,
            key: { ...index.key },
            ...(index.unique === undefined ? {} : { unique: index.unique }),
            ...(index.partialFilterExpression === undefined
              ? {}
              : { partialFilterExpression: index.partialFilterExpression }),
            ...(index.expireAfterSeconds === undefined
              ? {}
              : { expireAfterSeconds: index.expireAfterSeconds }),
          })),
        );
      }
    },
    close: () => client.close(),
  };
}
