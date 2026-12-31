// Containment incidents (AR-0146; 0060 40d, 0102 N2): unstable Nutrillium kept beyond containment
// risks an incident now and then, as a seeded timer. Each costs part of one behavior's uncontained
// stock (Flash is the most prone) and may injure crew. Less than a tenth of a kilo or so beyond
// containment risks nothing. Never anything catastrophic: contained stock
// and NT-7 to NT-9 are never touched. The watch runs only while something sits beyond containment;
// an incident that comes due after the excess has gone does nothing.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { GameDurationSchema } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind, type TimerKinds } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { UNSTABLE_IDS, type UnstableId } from './behaviors.js';
import { nutrilliumOf, settle, uncontainedAt, withNutrillium } from './stock.js';

export const NUTRILLIUM_INCIDENT_TIMER = 'nutrillium-incident';

/** A containment lining wears out (AR-0147): capacity drops, so the incident watch may start. */
export const LINING_WORN_TIMER = 'containment-lining-worn';

/** What incidents do beyond lost stock. Injuries wait for the medical system (E16). */
export interface NutrilliumHooks {
  readonly injured: (
    state: GalaxyState,
    commanderId: string,
    count: number,
    now: number,
  ) => GalaxyState;
}

export const NO_NUTRILLIUM_HOOKS: NutrilliumHooks = Object.freeze({
  injured: (state: GalaxyState) => state,
});

const IncidentPayloadSchema = z.null();

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Starts the incident watch if unstable stock sits beyond containment and none is running. */
export function ensureIncidentWatch(
  state: GalaxyState,
  commanderId: string,
  now: number,
): GalaxyState {
  const n = nutrilliumOf(state, commanderId);
  const minimum = tuning.nutrillium.incidents.value.minimum;
  if (!UNSTABLE_IDS.some((id) => uncontainedAt(n, now)[id] >= minimum)) return state;
  const watching = state.timers.some(
    (t) => t.kind === NUTRILLIUM_INCIDENT_TIMER && t.owner === commanderId,
  );
  if (watching) return state;
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { rng, seeds } = found.generator;
  const roll = rng(
    seeds.stream(state.seed, NUTRILLIUM_INCIDENT_TIMER, `${commanderId}/${String(state.sequence)}`),
  );
  const [low, high] = tuning.nutrillium.incidents.value.interval;
  const scheduled = scheduleTimer(
    state,
    {
      kind: NUTRILLIUM_INCIDENT_TIMER,
      duration: GameDurationSchema.parse(Math.round(roll.range(low, high))),
      payload: null,
      owner: commanderId,
    },
    now,
    INCIDENT_SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/** The incident timer kind, with what injuries do. */
export function nutrilliumTimerKinds(hooks: NutrilliumHooks = NO_NUTRILLIUM_HOOKS): TimerKinds {
  return defineTimerKinds({
    [NUTRILLIUM_INCIDENT_TIMER]: timerKind(IncidentPayloadSchema, (state, timer, { now, rng }) => {
      const commanderId = timer.owner;
      if (commanderId === null) return { state, events: [] };
      const n = nutrilliumOf(state, commanderId);
      const outside = uncontainedAt(n, now);
      const odds = tuning.nutrillium.incidents.value;
      const exposed = UNSTABLE_IDS.filter((id) => outside[id] >= odds.minimum);
      if (exposed.length === 0) return { state, events: [] };
      const smallest = tuning.nutrillium.smallest.value;
      const behavior: UnstableId = rng.weightedPick(
        exposed,
        (id) => outside[id] * odds.proneness[id],
      );
      const lost = outside[behavior] * rng.range(odds.lostShare[0], odds.lostShare[1]);
      const injuries = rng.chance(odds.injuryChance)
        ? 1 + Math.min(odds.maxInjuries - 1, Math.floor(rng.range(0, odds.maxInjuries)))
        : 0;
      const settled = settle(n, now);
      const left = (settled.stock[behavior] ?? 0) - lost;
      let next = withNutrillium(state, commanderId, {
        ...settled,
        stock: { ...settled.stock, [behavior]: left > smallest ? left : 0 },
      });
      if (injuries > 0) next = hooks.injured(next, commanderId, injuries, now);
      next = ensureIncidentWatch(next, commanderId, now);
      const events: EventInput[] = [
        {
          kind: 'nutrillium-incident',
          data: { behavior, lost: round3(lost), injuries },
        },
      ];
      return { state: next, events };
    }),
    [LINING_WORN_TIMER]: timerKind(IncidentPayloadSchema, (state, timer, { now }) => {
      const commanderId = timer.owner;
      if (commanderId === null) return { state, events: [] };
      return {
        state: ensureIncidentWatch(state, commanderId, now),
        events: [{ kind: 'containment-lining-worn', data: {} }],
      };
    }),
  });
}

/** For scheduling only (the payload schema); the game registers its kinds with its hooks. */
const INCIDENT_SCHEDULING_KINDS = nutrilliumTimerKinds();
