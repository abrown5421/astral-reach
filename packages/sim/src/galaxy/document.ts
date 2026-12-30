import { defineDocumentType, migration } from '../storage/index.js';
import {
  GalaxyStateSchema,
  GalaxyStateV1Schema,
  GalaxyStateV2Schema,
  GalaxyStateV3Schema,
  GalaxyStateV4Schema,
  GalaxyStateV5Schema,
  GalaxyStateV6Schema,
} from './state.js';

/** The galaxy document type and its migrations. */
export const GALAXY_DOCUMENT = defineDocumentType({
  name: 'galaxy',
  currentVersion: 6,
  current: GalaxyStateSchema,
  versions: {
    1: GalaxyStateV1Schema,
    2: GalaxyStateV2Schema,
    3: GalaxyStateV3Schema,
    4: GalaxyStateV4Schema,
    5: GalaxyStateV5Schema,
    6: GalaxyStateV6Schema,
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
    // 4 → 5 (AR-0092): Commanders record their status and their activity and visit times. Their
    // status follows `ownerlessSince`; with no record of either time, both start at the galaxy's
    // latest time, so nobody decays for a past nobody tracked.
    4: migration(GalaxyStateV4Schema, GalaxyStateV5Schema, (doc) => ({
      ...doc,
      schemaVersion: 5 as const,
      commanders: Object.fromEntries(
        Object.entries(doc.commanders).map(([id, commander]) => [
          id,
          {
            ...commander,
            status:
              commander.ownerlessSince === undefined ? ('active' as const) : ('ownerless' as const),
            lastActivityAt: doc.advancedTo,
            lastVisitAt: doc.advancedTo,
          },
        ]),
      ),
    })),
    // 5 → 6 (AR-0098): Commanders' recent events are kept for the "while you were away" report.
    // Nothing was kept before, so every log starts empty.
    5: migration(GalaxyStateV5Schema, GalaxyStateV6Schema, (doc) => ({
      ...doc,
      schemaVersion: 6 as const,
      eventLogs: {},
    })),
  },
});
