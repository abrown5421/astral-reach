import { defineDocumentType, migration } from '../storage/index.js';
import {
  GalaxyStateSchema,
  GalaxyStateV1Schema,
  GalaxyStateV2Schema,
  GalaxyStateV3Schema,
  GalaxyStateV4Schema,
} from './state.js';

/** The galaxy document type and its migrations. */
export const GALAXY_DOCUMENT = defineDocumentType({
  name: 'galaxy',
  currentVersion: 4,
  current: GalaxyStateSchema,
  versions: {
    1: GalaxyStateV1Schema,
    2: GalaxyStateV2Schema,
    3: GalaxyStateV3Schema,
    4: GalaxyStateV4Schema,
  },
  migrations: {
    // 1 → 2 (AR-0037): Commanders gain an optional `ownerlessSince`; every existing one is owned.
    1: migration(GalaxyStateV1Schema, GalaxyStateV2Schema, (doc) => ({
      ...doc,
      schemaVersion: 2 as const,
    })),
    // 2 → 3 (AR-0063): the galaxy pins its template version (0093). Every galaxy before it has
    // only ever had template version 1.
    2: migration(GalaxyStateV2Schema, GalaxyStateV3Schema, (doc) => ({
      ...doc,
      schemaVersion: 3 as const,
      templateVersion: 1,
    })),
    // 3 → 4 (AR-0091): the galaxy records its enrollment. Every galaxy before it was made by dev
    // tools, scenarios or tests, which place their Commanders directly: closed from the start.
    3: migration(GalaxyStateV3Schema, GalaxyStateV4Schema, (doc) => ({
      ...doc,
      schemaVersion: 4 as const,
      enrollment: {
        status: 'closed' as const,
        windowEndsAt: doc.createdAt,
        closedAt: doc.createdAt,
      },
    })),
  },
});
