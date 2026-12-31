// Mining (AR-0155; 0038 67f–67g, 0073 75c, 75g): Mining and Refining works a known deposit from
// the vessel, orbiting its body, and loads what it takes into the cargo hold. Anyone can mine
// anywhere (territory consequences come with territory, E24+); extractors arrive with structures
// (E21).
//
// A batch's yield is its rarity's base amount times the deposit's richness, the department's level,
// the best-plot bonus once a Core Sample struck the deposit's core (AR-0139), an optional Blasting
// Charge (Flash, AR-0147) and the extraction policy:
// - **sustainable** stops while half the accessible face is left, so it recovers fast (AR-0156);
// - **strip** takes more each batch and works the face down to nothing, so it recovers slowly.
// The yield is worked out when the batch ends, from the face as it is then: others mining the
// same deposit meanwhile leave less. What doesn't fit in the hold stays in the deposit.

import { z } from 'zod';
import { departmentsOf, taskKind, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { NUTRILLIUM_INPUT_KIND } from '../nutrillium/index.js';
import { NUTRILLIUM_ORE, type Body } from '../space/index.js';
import {
  bestPlotOf,
  galaxyOf,
  surveyedSystem,
  systemView,
  type LocationProvider,
  type SurveyedSystem,
} from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import { gradedOre, material, materialName } from './catalog.js';
import { faceAt, fullFace, takeFromFace, type DepositSite } from './faces.js';
import { cargoFree, loadCargo } from './stockpile.js';

export const MINE_DEPOSIT = 'mine-deposit';

export const EXTRACTION_POLICIES = ['sustainable', 'strip'] as const;
export const ExtractionPolicySchema = z.enum(EXTRACTION_POLICIES);
export type ExtractionPolicy = z.infer<typeof ExtractionPolicySchema>;

export const MineDepositParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  depositId: z.string().min(1),
  policy: ExtractionPolicySchema.default('sustainable'),
  /** Spend a little NT-1 (Flash) for a bigger batch (AR-0147). */
  blastingCharge: z.boolean().default(false),
});
export type MineDepositParams = z.output<typeof MineDepositParamsSchema>;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

interface Target {
  readonly system: SurveyedSystem;
  readonly body: Body;
  readonly site: DepositSite;
}

/** The deposit a batch is aimed at in the vessel's system, or why it can't be. */
function target(
  state: GalaxyState,
  commanderId: string,
  params: Pick<MineDepositParams, 'bodyId' | 'depositId'>,
  location: LocationProvider,
): Target | string {
  const systemId = location.locate(state, commanderId).systemId;
  const system = surveyedSystem(galaxyOf(state), systemId);
  const body = system?.bodies.find((b) => b.id === params.bodyId);
  if (system === undefined || body === undefined) return 'There is no such body here.';
  const known = systemView(state, commanderId, system, location).bodies.get(body.id);
  const designation = system.designations.bodies.get(body.id) ?? body.id;
  if (known === undefined || known.level < 2) {
    return `A detailed survey of ${designation} finds its deposits first.`;
  }
  const deposit = system.bodyDetail(body.id)?.deposits.find((d) => d.id === params.depositId);
  if (deposit === undefined) return `There is no such deposit on ${designation}.`;
  return { system, body, site: { systemId, bodyId: body.id, deposit } };
}

/** The most one batch may take from the face now, under a policy (kg). */
export function workable(
  state: GalaxyState,
  site: DepositSite,
  policy: ExtractionPolicy,
  at: number,
): number {
  const face = faceAt(state, site, at);
  const keep = policy === 'sustainable' ? tuning.mining.sustainableShare.value * fullFace(site) : 0;
  return round3(Math.max(0, face - keep));
}

/** What one batch yields before the face and the hold limit it (kg). */
export function batchYield(
  state: GalaxyState,
  commanderId: string,
  target: Target,
  params: Pick<MineDepositParams, 'policy' | 'blastingCharge'>,
): number {
  const m = tuning.mining;
  const rarity = material(target.site.deposit.material).rarity;
  const base = m.batch.value[rarity === null || rarity === 'varies' ? 'uncommon' : rarity];
  const level = departmentsOf(state, commanderId)?.['mining-and-refining'].level ?? 1;
  const plot =
    bestPlotOf(state, commanderId, target.system, target.body, target.site.deposit.id) === null
      ? 1
      : m.bestPlot.value;
  return round3(
    base *
      target.site.deposit.richness *
      (1 + m.perLevel.value * Math.max(0, level - 1)) *
      plot *
      (params.blastingCharge ? m.blastingCharge.value.bonus : 1) *
      (params.policy === 'strip' ? m.strip.value : 1),
  );
}

/** Why a batch can't start now, or undefined if it can. */
export function miningProblem(
  state: GalaxyState,
  commanderId: string,
  params: MineDepositParams,
  location: LocationProvider,
): string | undefined {
  const found = target(state, commanderId, params, location);
  if (typeof found === 'string') return found;
  const reach = location.reachProblem(state, commanderId, found.site.systemId, found.body.id);
  if (reach !== undefined) return reach;
  const name = materialName(found.site.deposit.material);
  if (workable(state, found.site, params.policy, state.advancedTo) <= 0) {
    return params.policy === 'sustainable'
      ? `Mining more ${name} here would strip the face. Strip it, or wait for it to recover.`
      : `The accessible face of this ${name} deposit is worked out for now.`;
  }
  if (cargoFree(state, commanderId) <= 0) return 'The cargo hold is full.';
  return undefined;
}

/** The `mine-deposit` task kind: one batch from a known deposit into the cargo hold. */
export function mineDepositKind(location: LocationProvider): TaskKind {
  return taskKind({
    id: MINE_DEPOSIT,
    name: 'Mining',
    lead: 'mining-and-refining',
    params: MineDepositParamsSchema,
    baseDuration: () => tuning.mining.batchTime.value,
    inputs: (_state, _commanderId, params) =>
      params.blastingCharge
        ? [
            {
              kind: NUTRILLIUM_INPUT_KIND,
              id: 'nt-1',
              amount: tuning.mining.blastingCharge.value.nt1,
            },
          ]
        : [],
    check: (state, commanderId, params) => miningProblem(state, commanderId, params, location),
    complete: (state, commanderId, task, { now }) => {
      const found = target(state, commanderId, task.params, location);
      if (typeof found === 'string') return { state, readouts: { kg: 0, reason: found } };
      const kg = round3(
        Math.min(
          batchYield(state, commanderId, found, task.params),
          workable(state, found.site, task.params.policy, now),
          cargoFree(state, commanderId),
        ),
      );
      const deposit = found.site.deposit;
      // The hold keeps Nutrillium ore by grade (AR-0158).
      const stored =
        deposit.material === NUTRILLIUM_ORE
          ? gradedOre(deposit.grade ?? 'standard')
          : deposit.material;
      const loaded = loadCargo(state, commanderId, stored, kg);
      const after = takeFromFace(loaded.state, found.site, loaded.added, now);
      return {
        state: after,
        readouts: {
          material: stored,
          kg: loaded.added,
          policy: task.params.policy,
          /** The share of the accessible face left. */
          face: round3(faceAt(after, found.site, now) / fullFace(found.site)),
        },
      };
    },
  });
}
