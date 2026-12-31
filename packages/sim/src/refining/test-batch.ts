// Test batches (AR-0158; 0060 40a, R4, R5, 40d, 40h): refining is experimentation. The player
// picks the refinery's settings and spends a little ore and time; the spectrum readout says how
// much of each behavior came out, and shapes the next try. A typical solve takes 5–15 batches.
//
// - A batch takes 2–5 kg of ore from the cargo hold and about 30 real minutes (R4).
// - The readout's hints point toward the behavior the player is looking for, as sharp as the
//   better of Mining and Refining's and Science's levels (R5): a trace from level 2, the best
//   single step from level 3, how far the nearest peak is from level 4. Nothing solves it.
// - Targeting NT-9 or an unstable behavior, and wild settings, risk an incident, lower with level
//   (40h): the batch is lost and sometimes someone is hurt (the injury hook, E16), never worse.
// - What comes out goes to the Nutrillium stock; unstable byproducts go to containment or are
//   vented by the vent order (40d).

import { z } from 'zod';
import { departmentsOf, taskKind, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gradedOre, MATERIAL_INPUT_KIND } from '../materials/index.js';
import {
  addNutrillium,
  behaviorLabel,
  NO_NUTRILLIUM_HOOKS,
  NutrilliumIdSchema,
  UNSTABLE_IDS,
  type NutrilliumHooks,
  type NutrilliumId,
} from '../nutrillium/index.js';
import { ORE_GRADES } from '../space/index.js';
import { tuning } from '../tuning/index.js';
import { landscapeOf } from './galaxy-landscape.js';
import {
  REFINERY_SETTINGS,
  refine,
  SETTING_NAMES,
  SettingsSchema,
  STEPS,
  type RefiningLandscape,
  type Settings,
} from './landscape.js';
import type { CommanderRefinery, TestBatchRecord } from './refinery-schema.js';

export const TEST_BATCH = 'test-batch';

export const TestBatchParamsSchema = z.strictObject({
  settings: SettingsSchema,
  /** kg of ore (R4: 2–5). */
  ore: z.number().min(2).max(5),
  grade: z.enum(ORE_GRADES).default('standard'),
  /** What the player is looking for: the hints point toward it. */
  target: NutrilliumIdSchema.default('nt-9'),
});
export type TestBatchParams = z.output<typeof TestBatchParamsSchema>;

const EMPTY: CommanderRefinery = Object.freeze({ tests: [] });

/** A Commander's refinery records (recent test batches). */
export function refineryOf(state: GalaxyState, commanderId: string): CommanderRefinery {
  return Object.hasOwn(state.refinery, commanderId)
    ? (state.refinery[commanderId] as CommanderRefinery)
    : EMPTY;
}

function withTest(state: GalaxyState, commanderId: string, test: TestBatchRecord): GalaxyState {
  const keep = tuning.refining.testBatch.value.history;
  const tests = [...refineryOf(state, commanderId).tests, test].slice(-keep);
  return { ...state, refinery: { ...state.refinery, [commanderId]: { tests } } };
}

/** The level that sharpens readouts: the better of Mining and Refining's and Science's (R5). */
export function readoutLevel(state: GalaxyState, commanderId: string): number {
  const departments = departmentsOf(state, commanderId);
  return Math.max(departments?.['mining-and-refining'].level ?? 1, departments?.science.level ?? 1);
}

const isUnstable = (id: NutrilliumId) => (UNSTABLE_IDS as readonly string[]).includes(id);

/** The chance a batch has an incident (40h): NT-9 and unstable targets, wild settings; lower with level. */
export function incidentChance(level: number, edge: number, target: NutrilliumId): number {
  const i = tuning.refining.incidents.value;
  const base = target === 'nt-9' ? i.nt9 : isUnstable(target) ? i.unstable : 0;
  const raw = base + i.perEdge * edge;
  return Math.max(0, Math.min(i.most, raw * (1 - i.perLevel * Math.max(0, level - 1))));
}

/** The settings one step away along each setting, in both directions. */
function neighbors(settings: Settings) {
  const out: { setting: (typeof REFINERY_SETTINGS)[number]; up: boolean; at: Settings }[] = [];
  for (const setting of REFINERY_SETTINGS) {
    for (const up of [true, false]) {
      const step = settings[setting] + (up ? 1 : -1);
      if (step < 1 || step > STEPS) continue;
      out.push({ setting, up, at: { ...settings, [setting]: step } });
    }
  }
  return out;
}

/** The share of a behavior refining at some settings gives. */
export function shareAt(
  landscape: RefiningLandscape,
  settings: Settings,
  behavior: NutrilliumId,
): number {
  return (
    refine(landscape, settings, 1, 'standard').spectrum.find((l) => l.behavior === behavior)
      ?.share ?? 0
  );
}

/** Steps from some settings to the nearest peak of a behavior (the most on any one setting). */
export function stepsToPeak(
  landscape: RefiningLandscape,
  settings: Settings,
  behavior: NutrilliumId,
): number {
  const peaks = landscape.peaks.filter((p) => p.behavior === behavior);
  return Math.min(
    ...peaks.map((p) => Math.max(...REFINERY_SETTINGS.map((s) => Math.abs(p.at[s] - settings[s])))),
  );
}

/** The readout's hints toward the target, as sharp as the level allows (R5). */
export function hintsFor(
  landscape: RefiningLandscape,
  settings: Settings,
  target: NutrilliumId,
  level: number,
): string[] {
  const here = shareAt(landscape, settings, target);
  const name = behaviorLabel(target);
  const hints: string[] = [];
  if (level >= 2) {
    hints.push(
      here >= tuning.refining.testBatch.value.trace
        ? `${name} trace detected.`
        : `No ${name} detected.`,
    );
  }
  if (level >= 3) {
    const best = neighbors(settings)
      .map((n) => ({ ...n, share: shareAt(landscape, n.at, target) }))
      .sort((a, b) => b.share - a.share)[0];
    hints.push(
      best !== undefined && best.share > here
        ? `${best.up ? 'Increase' : 'Decrease'} ${SETTING_NAMES[best.setting]}.`
        : `No single step improves ${name}.`,
    );
  }
  if (level >= 4) {
    const near = stepsToPeak(landscape, settings, target);
    hints.push(
      near === 0
        ? `On a ${name} peak.`
        : `A ${name} peak is ${String(near)} ${near === 1 ? 'step' : 'steps'} away.`,
    );
  }
  return hints;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** The `test-batch` task kind: a small refining run at chosen settings, read as a spectrum. */
export function testBatchKind(hooks: NutrilliumHooks = NO_NUTRILLIUM_HOOKS): TaskKind {
  return taskKind({
    id: TEST_BATCH,
    name: 'Test Batch',
    lead: 'mining-and-refining',
    params: TestBatchParamsSchema,
    baseDuration: () => tuning.refining.testBatch.value.time,
    inputs: (_state, _commanderId, params) => [
      { kind: MATERIAL_INPUT_KIND, id: gradedOre(params.grade), amount: params.ore },
    ],
    complete: (state, commanderId, task, { now, rng }) => {
      const { settings, ore, grade, target } = task.params;
      const landscape = landscapeOf(state);
      const out = refine(landscape, settings, ore, grade);
      const level = readoutLevel(state, commanderId);
      const incident = rng.chance(incidentChance(level, out.edgeness, target));
      const injuries = incident && rng.chance(tuning.refining.incidents.value.injuryChance) ? 1 : 0;
      let next = state;
      let vented = 0;
      if (!incident) {
        for (const line of out.spectrum) {
          if (line.kg <= 0) continue;
          const added = addNutrillium(next, commanderId, line.behavior, line.kg, now, {
            byproduct: line.behavior !== target,
          });
          next = added.state;
          vented += added.vented;
        }
      }
      if (injuries > 0) next = hooks.injured(next, commanderId, injuries, now);
      next = withTest(next, commanderId, {
        settings,
        target,
        grade,
        ore,
        shares: out.spectrum.map((l) => l.share),
        incident,
        at: now,
      });
      return {
        state: next,
        readouts: {
          target,
          spectrum: out.spectrum.map((l) => ({
            behavior: l.behavior,
            share: l.share,
            kg: incident ? 0 : l.kg,
          })),
          hints: hintsFor(landscape, settings, target, level),
          incident: incident
            ? injuries > 0
              ? 'The batch flared and was lost; one crew member was hurt.'
              : 'The batch flared and was lost. No one was hurt.'
            : null,
          injuries,
          vented: round4(vented),
        },
      };
    },
  });
}
