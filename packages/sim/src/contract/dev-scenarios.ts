// The scenario routes' contract (AR-0043): `GET /api/dev/scenarios` lists the repo's scenario files
// and `POST /api/dev/scenarios/:name/load` rebuilds one in the local database. Local and test only.

import { z } from 'zod';
import { CommanderIdSchema, GalaxyIdSchema } from '../galaxy/index.js';
import { ScenarioLabelSchema, ScenarioNameSchema } from '../scenarios/index.js';
import { GameDateSchema } from '../time/calendar.js';
import { AccountIdSchema } from './accounts.js';

export const ScenarioListResponseSchema = z.strictObject({
  scenarios: z.array(
    z.strictObject({
      name: ScenarioNameSchema,
      /** The scenario's description; null if the file isn't a valid scenario. */
      description: z.string().nullable(),
      /** Why the file isn't a valid scenario; null if it is. */
      problem: z.string().nullable(),
    }),
  ),
});
export type ScenarioListResponse = z.infer<typeof ScenarioListResponseSchema>;

export const ScenarioLoadResponseSchema = z.strictObject({
  scenario: ScenarioNameSchema,
  galaxyId: GalaxyIdSchema,
  /** True if a galaxy with this ID existed and was replaced. */
  replaced: z.boolean(),
  /** When the scenario started (server time when it was loaded; the galaxy's start). */
  startedAt: z.number().int(),
  /** Where it ended: server time now, after the dev clock skipped `skippedMs`. */
  serverTime: z.number().int(),
  skippedMs: z.number().int().nonnegative(),
  /** The galaxy's game date at `serverTime`. */
  gameDate: GameDateSchema,
  /** Each Commander's dev account, for `POST /api/dev/sign-in-as` (AR-0044). */
  commanders: z.array(
    z.strictObject({
      label: ScenarioLabelSchema,
      commanderId: CommanderIdSchema,
      accountId: AccountIdSchema,
      displayName: z.string(),
    }),
  ),
});
export type ScenarioLoadResponse = z.infer<typeof ScenarioLoadResponseSchema>;
