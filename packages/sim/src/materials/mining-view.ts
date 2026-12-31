// The mining view part (AR-0155): the deposits the Commander knows on the body the vessel orbits,
// how much of each accessible face is left, and what a batch would bring in under each policy.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { galaxyOf, surveyedSystem, systemView, type LocationProvider } from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import { GameDurationSchema } from '../time/index.js';
import { viewPart } from '../views/index.js';
import { materialName } from './catalog.js';
import { faceAt, fullFace } from './faces.js';
import { batchYield, EXTRACTION_POLICIES, miningProblem, workable } from './mining.js';
import { recoveryTime } from './regrowth.js';
import { cargoFree } from './stockpile.js';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export const MiningOptionSchema = z.strictObject({
  policy: z.enum(EXTRACTION_POLICIES),
  /** kg the next batch would load now, after the face and the hold. */
  kg: z.number().min(0),
  /** Why a batch can't start, or null. */
  problem: z.string().nullable(),
  /** How long the face would take to recover after that batch (game time), or null for never. */
  recovery: GameDurationSchema.nullable(),
});

export const MiningDepositViewSchema = z.strictObject({
  depositId: z.string(),
  material: z.string(),
  name: z.string(),
  /** The share of the accessible face left (0–1): public, like any depletion. */
  face: z.number().min(0).max(1),
  options: z.array(MiningOptionSchema),
});

export const MiningPartSchema = z.strictObject({
  /** The body the vessel orbits, or null away from any. */
  bodyId: z.string().nullable(),
  /** A batch's base time, before crew, heads and morale. */
  batchTime: GameDurationSchema,
  deposits: z.array(MiningDepositViewSchema),
});
export type MiningPart = z.infer<typeof MiningPartSchema>;

export function miningPart(
  state: GalaxyState,
  commanderId: string,
  now: number,
  location: LocationProvider,
): MiningPart {
  const batchTime = tuning.mining.batchTime.value;
  const here = location.locate(state, commanderId);
  const system = surveyedSystem(galaxyOf(state), here.systemId);
  const body = here.bodyId === null ? undefined : system?.bodies.find((b) => b.id === here.bodyId);
  if (system === undefined || body === undefined) return { bodyId: null, batchTime, deposits: [] };
  const known = systemView(state, commanderId, system, location).bodies.get(body.id);
  if (known === undefined || known.level < 2) return { bodyId: body.id, batchTime, deposits: [] };
  const deposits = system.bodyDetail(body.id)?.deposits ?? [];
  return {
    bodyId: body.id,
    batchTime,
    deposits: deposits.map((deposit) => {
      const site = { systemId: system.system.id, bodyId: body.id, deposit };
      const target = { system, body, site };
      return {
        depositId: deposit.id,
        material: deposit.material,
        name: materialName(deposit.material),
        face: round3(faceAt(state, site, now) / fullFace(site)),
        options: EXTRACTION_POLICIES.map((policy) => {
          const params = { bodyId: body.id, depositId: deposit.id, policy, blastingCharge: false };
          const kg = round3(
            Math.min(
              batchYield(state, commanderId, target, params),
              workable(state, site, policy, now),
              cargoFree(state, commanderId),
            ),
          );
          const full = fullFace(site);
          return {
            policy,
            kg,
            problem: miningProblem(state, commanderId, params, location) ?? null,
            recovery: recoveryTime(site, full, Math.max(0, faceAt(state, site, now) - kg)),
          };
        }),
      };
    }),
  };
}

export function miningViewPart(location: LocationProvider) {
  return viewPart(MiningPartSchema, (state, commanderId, now) =>
    miningPart(state, commanderId, now, location),
  );
}
