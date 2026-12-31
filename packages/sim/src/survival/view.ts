// The manifest view part (AR-0163; 0047 77e): what the vessel arrived with, one of the first
// screens a Commander sees, and the ship stores as they stand.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { materialName } from '../materials/index.js';
import { viewPart } from '../views/index.js';
import { awakeHeadcount, foodAt, foodRate, foodRunsOutAt } from './food.js';
import { manifestValue, startingManifest, storesOf } from './manifest.js';

const StoresSchema = z.strictObject({
  food: z.number().min(0),
  water: z.number().min(0),
  oxygen: z.number().min(0),
  nitrogen: z.number().min(0),
  medpacs: z.number().int().min(0),
  credits: z.number().min(0),
});

export const ManifestPartSchema = z.strictObject({
  /** The vessel's kit as it arrived. */
  starting: z.strictObject({
    crew: z.number().int().min(0),
    passengers: z.number().int().min(0),
    ...StoresSchema.shape,
    nt7: z.number().min(0),
    nt8: z.number().min(0),
    nt9: z.number().min(0),
    cargo: z.array(z.strictObject({ material: z.string(), name: z.string(), kg: z.number() })),
    /** The kit's total value in A.R.I. Credits: the same for every vessel (0047 77d). */
    value: z.number(),
  }),
  /** The ship stores now. */
  stores: StoresSchema,
  /** The food clock (AR-0164). */
  food: z.strictObject({
    /** Everyone awake, eating. */
    awake: z.number().int().min(0),
    /** kg eaten per game year at the current headcount and policy. */
    perYear: z.number().min(0),
    /** When the food runs out at this rate (epoch ms); null if no one is eating. */
    runsOutAt: z.number().int().nullable(),
    rationing: z.boolean(),
  }),
});
export type ManifestPart = z.infer<typeof ManifestPartSchema>;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function manifestPart(state: GalaxyState, commanderId: string): ManifestPart {
  const kit = startingManifest(state, commanderId);
  const now = state.advancedTo;
  const { water, oxygen, nitrogen, medpacs, credits, rationing } = storesOf(state, commanderId);
  const food = Math.round(foodAt(state, commanderId, now) * 100) / 100;
  const runsOut = foodRunsOutAt(state, commanderId);
  return {
    starting: {
      crew: kit.crew,
      passengers: kit.passengers,
      food: kit.food,
      ...kit.tanks,
      medpacs: kit.medpacs,
      credits: kit.credits,
      nt7: kit.nt7,
      nt8: kit.nt8,
      nt9: kit.nt9,
      cargo: Object.entries(kit.cargo).map(([material, kg]) => ({
        material,
        name: materialName(material),
        kg,
      })),
      value: round2(manifestValue(kit)),
    },
    stores: { food, water, oxygen, nitrogen, medpacs, credits },
    food: {
      awake: awakeHeadcount(state, commanderId),
      perYear: foodRate(state, commanderId),
      runsOutAt: runsOut === null ? null : Math.max(runsOut, now),
      rationing,
    },
  };
}

export const manifestViewPart = viewPart(ManifestPartSchema, (state, commanderId) =>
  manifestPart(state, commanderId),
);
