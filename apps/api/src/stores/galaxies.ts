// The galaxy store (AR-0017). One galaxy is one document: its GalaxyState (AR-0007), validated by
// its schema, migrated on read when older (AR-0005), and saved with optimistic concurrency on
// `stateVersion` (architecture rule 11): a save writes only if the stored version is the one the
// caller loaded, and increments it. Two requests that advance the same galaxy at once can't both
// win; the loser gets a typed CONFLICT and retries from a fresh load (the command path, AR-0020).
//
// A save never changes the galaxy's generator version (architecture rule 9): each galaxy keeps
// generating with the version it was created with.

import { GALAXY_DOCUMENT, type DocumentType } from '@astral-reach/sim';
import { MongoServerError, type Filter } from 'mongodb';
import {
  defineCollection,
  type CollectionDefinition,
  type DocumentSchema,
  type TypedCollection,
} from '../database/collection.js';

/** The fields the store relies on, present in every galaxy document version. */
export interface GalaxyRecord {
  readonly galaxyId: string;
  readonly stateVersion: number;
  readonly generatorVersion: number;
}

/** The `galaxies` collection for a galaxy document type (tests pass their own versions). */
export function galaxiesCollection<S extends DocumentSchema>(
  documentType: DocumentType<S>,
): CollectionDefinition<S> {
  return defineCollection({
    name: 'galaxies',
    schema: documentType.current,
    documentType,
    indexes: [{ name: 'galaxyId_unique', key: { galaxyId: 1 }, unique: true }],
  });
}

export const GALAXIES = galaxiesCollection(GALAXY_DOCUMENT);

export type GalaxyStoreError =
  | { readonly code: 'NOT_FOUND'; readonly galaxyId: string }
  | { readonly code: 'ALREADY_EXISTS'; readonly galaxyId: string }
  | {
      readonly code: 'CONFLICT';
      readonly galaxyId: string;
      readonly expectedVersion: number;
      readonly storedVersion: number;
    }
  | {
      readonly code: 'GENERATOR_VERSION_CHANGED';
      readonly galaxyId: string;
      readonly storedGeneratorVersion: number;
      readonly attemptedGeneratorVersion: number;
    };

export type GalaxyStoreResult<T> =
  | { readonly ok: true; readonly state: T }
  | { readonly ok: false; readonly error: GalaxyStoreError };

export interface GalaxyStore<T extends GalaxyRecord> {
  /** The galaxy's current state, migrated to the current format if stored in an older one. */
  load(galaxyId: string): Promise<GalaxyStoreResult<T>>;
  /**
   * Saves `state` only if the stored `stateVersion` equals `expectedVersion` (the version that
   * was loaded). Returns the saved state, whose `stateVersion` is `expectedVersion + 1`. A
   * document migrated on read is stored in the current format from this save on.
   */
  save(state: T, expectedVersion: number): Promise<GalaxyStoreResult<T>>;
  /** Stores a new galaxy (E09, tests). */
  create(state: T): Promise<GalaxyStoreResult<T>>;
  /**
   * Dev tools only (AR-0043): replaces the galaxy outright, or creates it. Its `stateVersion`
   * becomes one past the stored one, so a request that loaded the old galaxy gets a CONFLICT on
   * save and retries against the new one. Never used by game requests.
   */
  overwrite(state: T): Promise<T>;
  /** Dev tools only (AR-0045): every galaxy, by ID. Loads them whole; fine for a dev database. */
  list(): Promise<T[]>;
}

const DUPLICATE_KEY = 11000;

export function createGalaxyStore<T extends GalaxyRecord>(
  galaxies: TypedCollection<T>,
): GalaxyStore<T> {
  const byId = (galaxyId: string) => ({ galaxyId }) as Filter<T>;

  return {
    async load(galaxyId) {
      const state = await galaxies.findOne(byId(galaxyId));
      return state === null
        ? { ok: false, error: { code: 'NOT_FOUND', galaxyId } }
        : { ok: true, state };
    },

    async save(state, expectedVersion) {
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
        throw new RangeError(`expectedVersion must be a whole number, got ${expectedVersion}.`);
      }
      const { galaxyId, generatorVersion } = state;
      const next = { ...state, stateVersion: expectedVersion + 1 };
      const filter = { galaxyId, stateVersion: expectedVersion, generatorVersion } as Filter<T>;
      const { matched } = await galaxies.replaceOne(filter, next);
      if (matched) return { ok: true, state: next };

      // Nothing matched: say why, from what is stored now.
      const stored = await galaxies.findOne(byId(galaxyId));
      if (stored === null) return { ok: false, error: { code: 'NOT_FOUND', galaxyId } };
      if (stored.generatorVersion !== generatorVersion) {
        return {
          ok: false,
          error: {
            code: 'GENERATOR_VERSION_CHANGED',
            galaxyId,
            storedGeneratorVersion: stored.generatorVersion,
            attemptedGeneratorVersion: generatorVersion,
          },
        };
      }
      return {
        ok: false,
        error: { code: 'CONFLICT', galaxyId, expectedVersion, storedVersion: stored.stateVersion },
      };
    },

    list: () => galaxies.find({} as Filter<T>, { sort: { galaxyId: 1 } }),

    async overwrite(state) {
      for (;;) {
        const stored = await galaxies.findOne(byId(state.galaxyId));
        const next = { ...state, stateVersion: stored === null ? 0 : stored.stateVersion + 1 };
        if (stored === null) {
          try {
            await galaxies.insertOne(next);
            return next;
          } catch (error) {
            if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) throw error;
            continue; // created meanwhile: replace that one
          }
        }
        const filter = { galaxyId: state.galaxyId, stateVersion: stored.stateVersion } as Filter<T>;
        const { matched } = await galaxies.replaceOne(filter, next);
        if (matched) return next;
        // Saved meanwhile: go again from the newer version.
      }
    },

    async create(state) {
      try {
        await galaxies.insertOne(state);
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return { ok: false, error: { code: 'ALREADY_EXISTS', galaxyId: state.galaxyId } };
        }
        throw error;
      }
      return { ok: true, state };
    },
  };
}
