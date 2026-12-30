// Milestone progress (AR-0116; 0066, mechanics/milestones.md): where a Commander stands and what
// comes next, for the milestone panel. The next milestone's core requirement and each path list
// every criterion with its value, target and whether it holds, read from the same measures the
// engine awards by, so the panel always matches the rules. The ladder lists all 21, with the time
// each was awarded and what each unlocks.

import { z } from 'zod';
import { InterfaceStageSchema } from '../contract/interface.js';
import type { GalaxyState } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';
import { viewPart, type ViewPart } from '../views/index.js';
import { coreMet, milestonesOf, pathsMet } from './engine.js';
import { milestone, MILESTONES } from './ladder.js';
import {
  civilizationMeasures,
  criterionMet,
  criterionTarget,
  criterionValue,
  type CivilizationMeasures,
  type MeasureProviders,
} from './measures.js';
import {
  CriterionSchema,
  MILESTONE_COUNT,
  MilestoneNumberSchema,
  PATH_IDS,
  PATHS_NEEDED,
  type Criterion,
  type MilestoneNumber,
} from './schema.js';
import { unlockName } from './unlock-names.js';
import { unlocksAt } from './unlocks.js';

const CriterionProgressSchema = z.strictObject({
  criterion: CriterionSchema,
  value: z.number(),
  target: z.number(),
  met: z.boolean(),
});
export type CriterionProgress = z.infer<typeof CriterionProgressSchema>;

const PathProgressSchema = z.strictObject({
  criteria: z.array(CriterionProgressSchema),
  met: z.boolean(),
});

const UnlockNameSchema = z.strictObject({ id: z.string(), name: z.string() });

/** The `milestones` view part. */
export const MilestonesPartSchema = z.strictObject({
  /** The current milestone (number 0 and no name before Expedition). */
  current: z.strictObject({
    number: z.number().int().min(0).max(MILESTONE_COUNT),
    name: z.string().nullable(),
    stage: InterfaceStageSchema,
  }),
  /** The next milestone and the progress toward it, or null after Galactic Empire. */
  next: z
    .strictObject({
      number: MilestoneNumberSchema,
      name: z.string(),
      stage: InterfaceStageSchema,
      core: z.array(CriterionProgressSchema),
      coreMet: z.boolean(),
      /** The three paths (from milestone 6), any two of which are needed; null before. */
      paths: z
        .strictObject({
          expansion: PathProgressSchema,
          development: PathProgressSchema,
          influence: PathProgressSchema,
        })
        .nullable(),
      pathsMet: z.number().int().min(0).max(3),
      pathsNeeded: z.number().int(),
      unlocks: z.array(UnlockNameSchema),
    })
    .nullable(),
  /** All 21, in order. */
  ladder: z.array(
    z.strictObject({
      number: MilestoneNumberSchema,
      name: z.string(),
      stage: InterfaceStageSchema,
      awardedAt: RealTimestampSchema.nullable(),
      unlocks: z.array(UnlockNameSchema),
    }),
  ),
});
export type MilestonesPart = z.infer<typeof MilestonesPartSchema>;

const progress = (measures: CivilizationMeasures, criterion: Criterion): CriterionProgress => ({
  criterion,
  value: criterionValue(measures, criterion),
  target: criterionTarget(criterion),
  met: criterionMet(measures, criterion),
});

const unlocksOfMilestone = (n: MilestoneNumber) =>
  unlocksAt(n).map((id) => ({ id, name: unlockName(id) }));

/** Builds the `milestones` view part for a Commander, reading the measures through `providers`. */
export function milestonesPart(
  state: GalaxyState,
  commanderId: string,
  providers: MeasureProviders,
): MilestonesPart {
  const awarded = milestonesOf(state, commanderId).awarded;
  const reached = awarded.length;
  const current =
    reached === 0
      ? { number: 0, name: null, stage: 'vessel' as const }
      : (() => {
          const m = milestone(reached as MilestoneNumber);
          return { number: m.number, name: m.name, stage: m.stage };
        })();
  let next: MilestonesPart['next'] = null;
  if (reached < MILESTONE_COUNT) {
    const m = milestone((reached + 1) as MilestoneNumber);
    const measures = civilizationMeasures(state, commanderId, providers);
    const paths = m.paths;
    next = {
      number: m.number,
      name: m.name,
      stage: m.stage,
      core: m.core.map((c) => progress(measures, c)),
      coreMet: coreMet(m, measures),
      paths:
        paths === null
          ? null
          : (Object.fromEntries(
              PATH_IDS.map((id) => {
                const criteria = paths[id].map((c) => progress(measures, c));
                return [id, { criteria, met: criteria.every((c) => c.met) }];
              }),
            ) as NonNullable<MilestonesPart['next']>['paths']),
      pathsMet: pathsMet(m, measures),
      pathsNeeded: PATHS_NEEDED,
      unlocks: unlocksOfMilestone(m.number),
    };
  }
  return {
    current,
    next,
    ladder: MILESTONES.map((m) => ({
      number: m.number,
      name: m.name,
      stage: m.stage,
      awardedAt: awarded[m.number - 1]?.at ?? null,
      unlocks: unlocksOfMilestone(m.number),
    })),
  };
}

/** The `milestones` view part, reading the measures through the rules' providers. */
export function milestonesViewPart(
  providers: MeasureProviders,
): ViewPart<typeof MilestonesPartSchema> {
  return viewPart(MilestonesPartSchema, (state, commanderId) =>
    milestonesPart(state, commanderId, providers),
  );
}
