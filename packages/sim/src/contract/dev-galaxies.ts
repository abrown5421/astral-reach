// The dev state tools' contract (AR-0045): list the galaxies, read one's raw state, reset one.
// Local and test only, under `/api/dev/galaxies`.

import { z } from 'zod';
import {
  CommanderIdSchema,
  GalaxyIdSchema,
  GalaxyStateSchema,
  GalaxyStatusSchema,
} from '../galaxy/index.js';
import { ScenarioNameSchema } from '../scenarios/index.js';
import { SeedHexSchema } from '../seed/index.js';
import { AccountIdSchema } from './accounts.js';

export const DevGalaxyListResponseSchema = z.strictObject({
  galaxies: z.array(
    z.strictObject({
      galaxyId: GalaxyIdSchema,
      /** The galaxy seed, as hex. */
      seed: SeedHexSchema,
      generatorVersion: z.number().int(),
      commanderCount: z.number().int().nonnegative(),
      /** Enrolling or closed (AR-0091), and when the enrollment window ends. */
      status: GalaxyStatusSchema,
      windowEndsAt: z.number().int(),
      /** The scenario it was loaded from (AR-0043), or null. */
      scenario: ScenarioNameSchema.nullable(),
      createdAt: z.number().int(),
      advancedTo: z.number().int(),
      stateVersion: z.number().int(),
    }),
  ),
});
export type DevGalaxyListResponse = z.infer<typeof DevGalaxyListResponseSchema>;

/** The raw galaxy state, unfiltered, advanced to `serverTime` (not saved). */
export const DevGalaxyStateResponseSchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  serverTime: z.number().int(),
  state: GalaxyStateSchema,
});
export type DevGalaxyStateResponse = z.infer<typeof DevGalaxyStateResponseSchema>;

export const DevGalaxyResetResponseSchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  /** The scenario it was reloaded from, or null if it was recreated empty from its seed. */
  scenario: ScenarioNameSchema.nullable(),
  /** The galaxy's new start. */
  createdAt: z.number().int(),
  /** Server time: the reset galaxy is advanced to here. */
  serverTime: z.number().int(),
  /** Its Commanders, with their dev accounts when it came from a scenario. */
  commanders: z.array(
    z.strictObject({ commanderId: CommanderIdSchema, accountId: AccountIdSchema.nullable() }),
  ),
});
export type DevGalaxyResetResponse = z.infer<typeof DevGalaxyResetResponseSchema>;
