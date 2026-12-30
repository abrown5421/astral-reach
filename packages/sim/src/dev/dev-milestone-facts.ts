// Dev milestone facts (AR-0117): stand-ins for the facts later epics will measure (the arrival
// system mapped, the home world founded, the first wave awake, the first harvest, more people,
// holdings), so milestones can be earned by their criteria before those systems exist. Like the dev
// drills, they are local and test only, and never part of the game's own rules.
//
// The `set-dev-milestone-facts` dev action records the facts on the Commander's own entity; the dev
// measure providers read them. Setting facts awards nothing by itself: the next command or timer
// checks milestones, as in play.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import {
  changeKind,
  defineChangeKinds,
  entityPath,
  recordChange,
  viewEntity,
} from '../changes/index.js';
import { CommanderIdSchema, type GalaxyState } from '../galaxy/index.js';
import {
  FLAG_MEASURES,
  type FlagMeasure,
  withProviders,
  type HoldingFact,
} from '../milestones/index.js';

const FlagsSchema = z.strictObject(
  Object.fromEntries(
    FLAG_MEASURES.filter((f) => f !== 'started').map((f) => [f, z.boolean().optional()]),
  ) as Record<Exclude<FlagMeasure, 'started'>, z.ZodOptional<z.ZodBoolean>>,
);

const DevFactsSchema = z.strictObject({
  flags: FlagsSchema,
  /** People added to the population. */
  population: z.number().int().min(0).max(10_000_000),
  /** Holdings, all in the home system. */
  holdings: z.number().int().min(0).max(1_000),
});
type DevFacts = z.infer<typeof DevFactsSchema>;

const NO_FACTS: DevFacts = { flags: {}, population: 0, holdings: 0 };

const FactsChangeSchema = z.strictObject({
  flags: FlagsSchema.optional(),
  population: DevFactsSchema.shape.population.optional(),
  holdings: DevFactsSchema.shape.holdings.optional(),
});

export const DEV_FACT_CHANGE_KINDS = defineChangeKinds({
  'dev-milestone-facts': changeKind(FactsChangeSchema, (entity, change) => {
    const current = entity as DevFacts;
    return {
      flags: { ...current.flags, ...change.flags },
      population: change.population ?? current.population,
      holdings: change.holdings ?? current.holdings,
    };
  }),
});

const devFactsEntity = (commanderId: string): string =>
  entityPath(['commander', commanderId], ['milestones', 'dev']);

/** A Commander's dev milestone facts. */
export function devMilestoneFacts(state: GalaxyState, commanderId: string): DevFacts {
  if (!Object.hasOwn(state.commanders, commanderId)) return NO_FACTS;
  const viewed = viewEntity<DevFacts>(
    state,
    devFactsEntity(commanderId),
    NO_FACTS,
    DEV_FACT_CHANGE_KINDS,
  );
  if (!viewed.ok) throw new Error(viewed.error.message);
  return viewed.value;
}

/** Sets some of a Commander's dev milestone facts; the rest stay as they were. */
export const setDevMilestoneFacts = defineAction(
  'set-dev-milestone-facts',
  {
    commanderId: CommanderIdSchema,
    flags: FlagsSchema.optional(),
    population: DevFactsSchema.shape.population.optional(),
    holdings: DevFactsSchema.shape.holdings.optional(),
  },
  (state, { commanderId, flags, population, holdings }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    if (flags === undefined && population === undefined && holdings === undefined) {
      return reject('VALIDATION', 'Name a flag, a population or holdings.');
    }
    const data = {
      ...(flags === undefined ? {} : { flags }),
      ...(population === undefined ? {} : { population }),
      ...(holdings === undefined ? {} : { holdings }),
    };
    const recorded = recordChange(
      state,
      { entity: devFactsEntity(commanderId), kind: 'dev-milestone-facts', data },
      now,
      DEV_FACT_CHANGE_KINDS,
    );
    if (!recorded.ok) return reject('INVALID_CONTEXT', recorded.error.message);
    return { state: recorded.value.state, events: [] };
  },
);

const flagSource =
  (flag: Exclude<FlagMeasure, 'started'>) => (state: GalaxyState, commanderId: string) =>
    devMilestoneFacts(state, commanderId).flags[flag] === true;

/** The measure sources the dev facts add (local and test only). */
export const DEV_MEASURE_SOURCES: Parameters<typeof withProviders>[1] = {
  population: [(state, commanderId) => devMilestoneFacts(state, commanderId).population],
  holdings: [
    (state, commanderId): HoldingFact[] =>
      Array.from({ length: devMilestoneFacts(state, commanderId).holdings }, (_, i) => ({
        id: `dev-holding-${i + 1}`,
        systemId: 'dev-home-system',
        sectorId: 'dev-home-sector',
        distanceFromCapitalLy: 0,
      })),
  ],
  flags: {
    arrivalSystemMapped: [flagSource('arrivalSystemMapped')],
    homeWorldFounded: [flagSource('homeWorldFounded')],
    firstWaveAwake: [flagSource('firstWaveAwake')],
    firstHarvest: [flagSource('firstHarvest')],
  },
};
