// Faction trouble (AR-0122; 0079 63d, 63g, 0099 F5): a faction at low favor causes trouble in its
// own area long before the whole civilization is at risk. Only the combined total can end the game.
//
// - Trouble modifiers by the faction's tier: Unfriendly 10%, Hostile 25%, Hated 40%, in its area.
//   Other systems ask `troubleModifier` and apply it in their own way (their epics).
// - Severe events at Hated (mutiny risk, strikes, desertion, uprisings, sabotage, protests): while a
//   faction is Hated, a seeded check runs on a timer and may raise its severe event.
// - Offline cap (63g): at most one severe event per faction while the Commander is away, that is,
//   since their last visit.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { childSeed } from '../seed/index.js';
import { defineTimerKinds, scheduleTimer, timerKind, type TimerKinds } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { favorValue } from './fading.js';
import { internalFactionType, type InternalFactionType } from './holders.js';
import { FavorHolderIdSchema, type CommanderFavor, type FavorRecord } from './schema.js';
import { favorTier, type FavorTier } from './tiers.js';

/** The areas factions cause trouble in (0079 63d). */
export const TROUBLE_AREAS = [
  'task-speed',
  'growth',
  'sabotage',
  'research',
  'industry-output',
  'defenses',
  'prices',
  'morale',
  'holdings',
] as const;
export type TroubleArea = (typeof TROUBLE_AREAS)[number];

/** A faction's severe event at Hated (0099 F5). */
export const SEVERE_EVENTS = [
  'mutiny',
  'strike',
  'desertion',
  'uprising',
  'sabotage',
  'protest',
] as const;
export type SevereEvent = (typeof SEVERE_EVENTS)[number];

/** Each faction's area of trouble and its severe event, if it has one (0079 63d). */
export const FACTION_TROUBLE: Readonly<
  Record<InternalFactionType, { readonly area: TroubleArea; readonly severe: SevereEvent | null }>
> = {
  crew: { area: 'task-speed', severe: 'mutiny' },
  colonists: { area: 'growth', severe: null },
  'ari-loyalists': { area: 'sabotage', severe: 'sabotage' },
  academy: { area: 'research', severe: null },
  guilds: { area: 'industry-output', severe: 'strike' },
  guard: { area: 'defenses', severe: 'desertion' },
  exchange: { area: 'prices', severe: null },
  remembrance: { area: 'morale', severe: 'protest' },
  frontier: { area: 'holdings', severe: 'uprising' },
  conquered: { area: 'holdings', severe: 'uprising' },
};

/** The trouble a faction at `tier` causes in its area: 0 at Neutral or better (0099 F5). */
export function troubleStrength(tier: FavorTier): number {
  const by = tuning.favor.troubleByTier.value;
  switch (tier) {
    case 'unfriendly':
      return by.unfriendly;
    case 'hostile':
      return by.hostile;
    case 'hated':
      return by.hated;
    default:
      return 0;
  }
}

export interface TroubleCause {
  readonly holderId: string;
  readonly tier: FavorTier;
  readonly strength: number;
}

export interface TroubleModifier {
  /** The strongest trouble in the area, 0–1 (0.25 is a 25% effect). */
  readonly strength: number;
  /** Every faction causing trouble there, strongest first, so the UI can name them. */
  readonly causes: readonly TroubleCause[];
}

const holdersOf = (state: GalaxyState, commanderId: string): CommanderFavor['holders'] =>
  state.favor[commanderId]?.holders ?? {};

/**
 * The trouble the Commander's factions cause in `area` at `now`: the strongest faction's, with
 * every faction in trouble listed (Frontier and conquered peoples share `holdings`; each system
 * applies its own holding's cause).
 */
export function troubleModifier(
  state: GalaxyState,
  commanderId: string,
  area: TroubleArea,
  now: number,
): TroubleModifier {
  const causes = Object.entries(holdersOf(state, commanderId))
    .flatMap(([holderId, record]) => {
      const type = internalFactionType(holderId);
      if (type === null || FACTION_TROUBLE[type].area !== area) return [];
      if (type === 'ari-loyalists' && suppressed(state, commanderId)) return [];
      const tier = favorTier(favorValue(record, now));
      const strength = troubleStrength(tier);
      return strength > 0 ? [{ holderId, tier, strength }] : [];
    })
    .sort((a, b) => b.strength - a.strength || a.holderId.localeCompare(b.holderId));
  return { strength: causes[0]?.strength ?? 0, causes };
}

/** The timer that checks a Hated faction for its severe event. */
export const FACTION_TROUBLE_TIMER = 'faction-trouble-check';
/** Event: a Hated faction's severe event (a mutiny risk, a strike, …). */
export const FACTION_SEVERE_EVENT = 'faction-severe-event';

const TroubleCheckPayloadSchema = z.strictObject({ holderId: FavorHolderIdSchema });

/** The seeded stream for a faction's severe event checks, drawn fresh for each check time. */
function troubleRoll(state: GalaxyState, commanderId: string, holderId: string, at: number) {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { generator } = found;
  const stream = generator.seeds.stream(state.seed, 'favor-trouble', `${commanderId}/${holderId}`);
  return generator.rng(childSeed(stream, String(at)));
}

/** A suppressed underground causes no trouble (AR-0123); a purged one is gone. */
const suppressed = (state: GalaxyState, commanderId: string) =>
  state.favor[commanderId]?.underground?.suppressedAt !== undefined;

const severeOf = (holderId: string): SevereEvent | null => {
  const type = internalFactionType(holderId);
  return type === null ? null : FACTION_TROUBLE[type].severe;
};

const isHated = (record: FavorRecord, at: number) => favorTier(favorValue(record, at)) === 'hated';

const hasCheck = (state: GalaxyState, commanderId: string, holderId: string) =>
  state.timers.some(
    (t) =>
      t.kind === FACTION_TROUBLE_TIMER &&
      t.owner === commanderId &&
      (t.payload as { holderId?: string } | null)?.holderId === holderId,
  );

// Only to validate payloads when scheduling; the real kind (with its handler) is
// FAVOR_TIMER_KINDS.
const SCHEDULING_KINDS = defineTimerKinds({
  [FACTION_TROUBLE_TIMER]: timerKind(TroubleCheckPayloadSchema, (state) => ({
    state,
    events: [],
  })),
});

function scheduleCheck(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  now: number,
): GalaxyState {
  const scheduled = scheduleTimer(
    state,
    {
      kind: FACTION_TROUBLE_TIMER,
      duration: tuning.favor.severeEventCheckEvery.value,
      payload: { holderId },
      owner: commanderId,
    },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/**
 * Starts the severe event checks of every Hated faction that has a severe event and no check
 * running. The favor change API calls it after every change.
 */
export function ensureTroubleChecks(
  state: GalaxyState,
  commanderId: string,
  now: number,
): GalaxyState {
  let next = state;
  for (const [holderId, record] of Object.entries(holdersOf(state, commanderId))) {
    if (severeOf(holderId) === null || !isHated(record, now)) continue;
    if (!hasCheck(next, commanderId, holderId))
      next = scheduleCheck(next, commanderId, holderId, now);
  }
  return next;
}

function withSevereAt(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  at: number,
): GalaxyState {
  const favor = state.favor[commanderId] as CommanderFavor;
  const record = favor.holders[holderId] as FavorRecord;
  return {
    ...state,
    favor: {
      ...state.favor,
      [commanderId]: {
        ...favor,
        holders: { ...favor.holders, [holderId]: { ...record, severeAt: at } },
      },
    },
  };
}

/** The favor timer kinds: the severe event check. */
export const FAVOR_TIMER_KINDS: TimerKinds = defineTimerKinds({
  [FACTION_TROUBLE_TIMER]: timerKind(TroubleCheckPayloadSchema, (state, timer, { now }) => {
    const commanderId = timer.owner;
    const { holderId } = timer.payload;
    const record = commanderId === null ? undefined : holdersOf(state, commanderId)[holderId];
    const severe = severeOf(holderId);
    // The faction is gone, or has climbed out of Hated: the checks stop.
    if (
      commanderId === null ||
      record === undefined ||
      severe === null ||
      !isHated(record, now) ||
      (holderId === 'ari-loyalists' && suppressed(state, commanderId))
    ) {
      return { state, events: [] };
    }
    let next = scheduleCheck(state, commanderId, holderId, now);
    const events: EventInput[] = [];
    const lastVisit = state.commanders[commanderId]?.lastVisitAt ?? 0;
    // Once per faction while the Commander is away (0079 63g).
    const capped = record.severeAt !== undefined && record.severeAt > lastVisit;
    const chance = tuning.favor.severeEventChance.value;
    if (!capped && troubleRoll(state, commanderId, holderId, now).chance(chance)) {
      next = withSevereAt(next, commanderId, holderId, now);
      events.push({
        kind: FACTION_SEVERE_EVENT,
        data: { holderId, factionType: internalFactionType(holderId), severe },
      });
    }
    return { state: next, events };
  }),
});
