// The galaxy store (AR-0017). One galaxy is one document: its GalaxyState (AR-0007), validated by
// its schema, migrated on read when older (AR-0005), and saved with optimistic concurrency on
// `stateVersion` (architecture rule 11): a save writes only if the stored version is the one the
// caller loaded, and increments it. Two requests that advance the same galaxy at once can't both
// win; the loser gets a typed CONFLICT and retries from a fresh load (the command path, AR-0020).
//
// A save never changes the galaxy's generator version (architecture rule 9): each galaxy keeps
// generating with the version it was created with.
//
// At most one galaxy is enrolling at a time (0096 Y3, AR-0091): a unique index over the enrolling
// galaxies makes a second one's creation fail, so racing creators end up with one galaxy.

import {
  EnrollmentSchema,
  GALAXY_DOCUMENT,
  GalaxyIdSchema,
  RealTimestampSchema,
  SeedSchema,
  TemplateVersionSchema,
  type DocumentType,
  type GalaxyStatus,
} from '@astral-reach/sim';
import { MongoServerError, type Filter } from 'mongodb';
import { z } from 'zod';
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

/** The index that lets only one galaxy enroll at a time (0096 Y3). */
const ENROLLING_INDEX = 'one_enrolling_galaxy';

/**
 * The fields a galaxy summary is made from (AR-0091), read without the rest of the galaxy. They
 * exist from document version 4 on; a later format change must keep them or change this.
 */
export const GalaxySummaryFieldsSchema = z.object({
  galaxyId: GalaxyIdSchema,
  seed: SeedSchema,
  templateVersion: TemplateVersionSchema,
  createdAt: RealTimestampSchema,
  enrollment: EnrollmentSchema,
  /** Counted only; a Commander's shape may differ between versions. */
  commanders: z.record(z.string(), z.unknown()),
});
export type GalaxySummaryFields = z.infer<typeof GalaxySummaryFieldsSchema>;

/** The `galaxies` collection for a galaxy document type (tests pass their own versions). */
export function galaxiesCollection<S extends DocumentSchema>(
  documentType: DocumentType<S>,
): CollectionDefinition<S> {
  return defineCollection({
    name: 'galaxies',
    schema: documentType.current,
    documentType,
    indexes: [
      { name: 'galaxyId_unique', key: { galaxyId: 1 }, unique: true },
      {
        name: ENROLLING_INDEX,
        key: { 'enrollment.status': 1 },
        unique: true,
        partialFilterExpression: { 'enrollment.status': 'enrolling' },
      },
    ],
  });
}

export const GALAXIES = galaxiesCollection(GALAXY_DOCUMENT);

export type GalaxyStoreError =
  | { readonly code: 'NOT_FOUND'; readonly galaxyId: string }
  | { readonly code: 'ALREADY_EXISTS'; readonly galaxyId: string }
  /** Creating an enrolling galaxy while another is enrolling (0096 Y3). */
  | { readonly code: 'ENROLLING_EXISTS'; readonly galaxyId: string }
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
  /**
   * Stores a new galaxy (E09, tests). An enrolling galaxy is refused with ENROLLING_EXISTS while
   * another one is enrolling.
   */
  create(state: T): Promise<GalaxyStoreResult<T>>;
  /**
   * Summary fields of the galaxies with an enrollment (document version 4 on), oldest first: all
   * of them, or those with `status`, or among `galaxyIds`. Cheap: the rest of each galaxy stays in
   * the database.
   */
  summaries(filter?: {
    readonly status?: GalaxyStatus;
    readonly galaxyIds?: readonly string[];
  }): Promise<GalaxySummaryFields[]>;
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

    summaries(filter = {}) {
      const status = filter.status ?? { $exists: true };
      const ids =
        filter.galaxyIds === undefined ? {} : { galaxyId: { $in: [...filter.galaxyIds] } };
      return galaxies.findFields(
        { 'enrollment.status': status, ...ids } as Filter<T>,
        GalaxySummaryFieldsSchema,
        { sort: { createdAt: 1, galaxyId: 1 } },
      );
    },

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
          const code =
            clashedIndex(error) === ENROLLING_INDEX ? 'ENROLLING_EXISTS' : 'ALREADY_EXISTS';
          return { ok: false, error: { code, galaxyId: state.galaxyId } };
        }
        throw error;
      }
      return { ok: true, state };
    },
  };
}

/** Which unique index a duplicate-key error clashed on. */
function clashedIndex(error: MongoServerError): string {
  const keyPattern: unknown = error['keyPattern'];
  if (typeof keyPattern === 'object' && keyPattern !== null && 'enrollment.status' in keyPattern) {
    return ENROLLING_INDEX;
  }
  return error.message.includes(ENROLLING_INDEX) ? ENROLLING_INDEX : 'galaxyId_unique';
}
