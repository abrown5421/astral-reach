import { defineDocumentType, migration } from '../storage/index.js';
import { GalaxyStateSchema, GalaxyStateV1Schema, GalaxyStateV2Schema } from './state.js';

/** The galaxy document type and its migrations. */
export const GALAXY_DOCUMENT = defineDocumentType({
  name: 'galaxy',
  currentVersion: 2,
  current: GalaxyStateSchema,
  versions: { 1: GalaxyStateV1Schema, 2: GalaxyStateV2Schema },
  migrations: {
    // 1 → 2 (AR-0037): Commanders gain an optional `ownerlessSince`; every existing one is owned.
    1: migration(GalaxyStateV1Schema, GalaxyStateV2Schema, (doc) => ({
      ...doc,
      schemaVersion: 2 as const,
    })),
  },
});
