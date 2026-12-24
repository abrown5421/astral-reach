// Where each scenario-loaded galaxy came from (AR-0043, 0051): the scenario's name, when it was
// loaded, and its Commanders' labels and dev accounts. Dev tools only: the collection exists only
// where dev tools can, and the galaxy document itself never records it.

import {
  AccountIdSchema,
  CommanderIdSchema,
  GalaxyIdSchema,
  RealTimestampSchema,
  ScenarioLabelSchema,
  ScenarioNameSchema,
} from '@astral-reach/sim';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

export const DevScenarioLoadSchema = z.strictObject({
  schemaVersion: z.literal(1),
  galaxyId: GalaxyIdSchema,
  scenario: ScenarioNameSchema,
  /** The base time it was run from (server time when it was loaded). */
  loadedAt: RealTimestampSchema,
  commanders: z.array(
    z.strictObject({
      label: ScenarioLabelSchema,
      commanderId: CommanderIdSchema,
      accountId: AccountIdSchema,
    }),
  ),
});
export type DevScenarioLoad = z.infer<typeof DevScenarioLoadSchema>;

export const DEV_SCENARIOS = defineCollection({
  name: 'dev_scenarios',
  schema: DevScenarioLoadSchema,
  indexes: [{ name: 'galaxyId_unique', key: { galaxyId: 1 }, unique: true }],
});

export interface DevScenarioStore {
  /** Records (or replaces) where a galaxy came from. */
  record(load: DevScenarioLoad): Promise<void>;
  /** Where a galaxy came from, or null if it wasn't loaded from a scenario. */
  find(galaxyId: string): Promise<DevScenarioLoad | null>;
  /** Every record, for listing galaxies. */
  all(): Promise<DevScenarioLoad[]>;
}

export function createDevScenarioStore(
  collection: TypedCollection<DevScenarioLoad>,
): DevScenarioStore {
  return {
    async record(load) {
      await collection.replaceOne({ galaxyId: load.galaxyId }, load, { upsert: true });
    },
    find: (galaxyId) => collection.findOne({ galaxyId }),
    all: () => collection.find({}, { sort: { galaxyId: 1 } }),
  };
}
