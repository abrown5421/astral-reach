// The milestone engine (AR-0112; 0066 49b–49c, 0098). After each command and each resolved timer,
// every Commander's next milestone is checked; if it's met it's awarded, and the one after is
// checked, so several can be awarded at once (during catch-up too). Criteria can be met in any
// order, but the awards always go 1, 2, 3, … Each award records the milestone and its time and
// emits a `milestone-awarded` event. Nothing removes an award: losing holdings, a succession or
// neglect decay never takes a milestone back (49c).
//
// An award's time is the time of the command or timer after which its criteria first held. State
// only changes at those moments, so that is when the criteria became true, and catch-up gives the
// same awards in one advance as in many.
//
// Survey at Landfall (49b): a Commander who founds the home world before mapping the arrival system
// is awarded Survey with Landfall.

import type {
  CommandDefinition,
  CommandRegistry,
  EventInput,
  HandlerResult,
} from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { TimerKind, TimerKinds } from '../timers/index.js';
import { milestone } from './ladder.js';
import {
  civilizationMeasures,
  criterionMet,
  MEASURE_PROVIDERS,
  type CivilizationMeasures,
  type MeasureProviders,
} from './measures.js';
import { MILESTONE_COUNT, PATH_IDS, PATHS_NEEDED, type Milestone } from './schema.js';
import type { AwardedMilestone, CommanderMilestones } from './state.js';

/** The event emitted for each award. */
export const MILESTONE_AWARDED_EVENT = 'milestone-awarded';

const NONE: CommanderMilestones = Object.freeze({ awarded: [], closed: 0 });

/** A Commander's milestones (none if they have no entry). */
export function milestonesOf(state: GalaxyState, commanderId: string): CommanderMilestones {
  return Object.hasOwn(state.milestones, commanderId)
    ? (state.milestones[commanderId] as CommanderMilestones)
    : NONE;
}

/** The highest milestone a Commander has been awarded (0 before Expedition). */
export function currentMilestone(state: GalaxyState, commanderId: string): number {
  return milestonesOf(state, commanderId).awarded.length;
}

/** Whether a milestone's core requirement holds (with Survey's Landfall exception). */
export function coreMet(m: Milestone, measures: CivilizationMeasures): boolean {
  if (m.core.every((c) => criterionMet(measures, c))) return true;
  // Survey at Landfall (49b): founding counts as having surveyed enough.
  return m.number === 2 && measures.flags.homeWorldFounded;
}

/** How many of a milestone's paths are met (0 for milestones without paths). */
export function pathsMet(m: Milestone, measures: CivilizationMeasures): number {
  if (m.paths === null) return 0;
  const paths = m.paths;
  return PATH_IDS.filter((p) => paths[p].every((c) => criterionMet(measures, c))).length;
}

/** Whether a milestone's criteria hold: its core and, from milestone 6, any 2 of its 3 paths. */
export function milestoneMet(m: Milestone, measures: CivilizationMeasures): boolean {
  if (!coreMet(m, measures)) return false;
  return m.paths === null || pathsMet(m, measures) >= PATHS_NEEDED;
}

/** The `milestone-awarded` event for a Commander's award of `m`. */
export function milestoneAwardedEvent(commanderId: string, m: Milestone): EventInput {
  return {
    kind: MILESTONE_AWARDED_EVENT,
    commanderId,
    data: { number: m.number, id: m.id, name: m.name, stage: m.stage },
  };
}

export interface Awarded {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
}

/** Awards a Commander every milestone now met, in order from their next one. */
export function awardMilestones(
  state: GalaxyState,
  commanderId: string,
  at: number,
  providers: MeasureProviders = MEASURE_PROVIDERS,
): Awarded {
  if (!Object.hasOwn(state.commanders, commanderId)) return { state, events: [] };
  const awarded: AwardedMilestone[] = [...milestonesOf(state, commanderId).awarded];
  // Awards don't change the measures, so one reading serves every milestone checked now.
  const measures = civilizationMeasures(state, commanderId, providers);
  const events: EventInput[] = [];
  while (awarded.length < MILESTONE_COUNT) {
    const next = milestone((awarded.length + 1) as Milestone['number']);
    if (!milestoneMet(next, measures)) break;
    awarded.push({ number: next.number, at });
    events.push(milestoneAwardedEvent(commanderId, next));
  }
  if (events.length === 0) return { state, events };
  return {
    state: {
      ...state,
      milestones: {
        ...state.milestones,
        [commanderId]: { awarded, closed: milestonesOf(state, commanderId).closed },
      },
    },
    events,
  };
}

/** Checks every Commander's next milestone, in ID order, and awards what's met. */
export function checkMilestones(
  state: GalaxyState,
  at: number,
  providers: MeasureProviders = MEASURE_PROVIDERS,
): Awarded {
  let next = state;
  const events: EventInput[] = [];
  for (const commanderId of Object.keys(state.commanders).sort()) {
    const result = awardMilestones(next, commanderId, at, providers);
    next = result.state;
    events.push(...result.events);
  }
  return { state: next, events };
}

/** Timer kinds that check milestones after each resolution, at the timer's end time. */
export function withMilestoneTimerChecks(
  kinds: TimerKinds,
  providers: MeasureProviders = MEASURE_PROVIDERS,
): TimerKinds {
  const wrapped: Record<string, TimerKind> = {};
  for (const [id, kind] of Object.entries(kinds)) {
    wrapped[id] = {
      payload: kind.payload,
      resolve: (state, timer, context) => {
        const outcome = kind.resolve(state, timer, context);
        const checked = checkMilestones(outcome.state, context.now, providers);
        return { state: checked.state, events: [...outcome.events, ...checked.events] };
      },
    };
  }
  return Object.freeze(wrapped);
}

/** A command registry whose commands check milestones after they apply, at the command's time. */
export function withMilestoneCommandChecks<R extends CommandRegistry>(
  registry: R,
  providers: MeasureProviders = MEASURE_PROVIDERS,
): R {
  const definitions: Record<string, CommandDefinition> = {};
  for (const [type, definition] of Object.entries(registry.definitions)) {
    definitions[type] = {
      ...definition,
      handle: (state, command, context): HandlerResult => {
        const result = definition.handle(state, command, context);
        if ('rejected' in result) return result;
        const checked = checkMilestones(result.state, context.now, providers);
        return { state: checked.state, events: [...result.events, ...checked.events] };
      },
    };
  }
  return Object.freeze({ ...registry, definitions: Object.freeze(definitions) }) as R;
}
