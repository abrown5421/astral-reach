// The one way favor changes (AR-0118; 0029, 0099 F4, F5). Every later system changes favor through
// `changeFavor` or `applyFavorChanges`: each change carries a source (deliberate or ambient) and a
// reason, and lands in the Commander's capped favor log.
//
// The one-tier cap (0099 F5, 0062 92g): one event lowers an internal faction by at most one tier,
// stopping at the bottom of the next tier down, and lowers the combined total by at most one tier
// too. If the factions' losses would take the combined total further, the losses are scaled down
// together until it stops at the bottom of the next tier down.

import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { combinedFavor, factionPopulation, influenceWeights } from './combined.js';
import { updateCollapse } from './collapse.js';
import { ARI_HOLDER } from './holders.js';
import { favorRecordAt, favorValue, withRestShift } from './fading.js';
import { FAVOR_HELD_BACK_EVENT, OFFLINE_FLOORS, offlineFloorApplies } from './offline.js';
import {
  FAVOR_LOG_LENGTH,
  type CommanderFavor,
  type FavorHolderKind,
  type FavorLogEntry,
  type FavorRecord,
  type FavorSource,
} from './schema.js';
import { clampFavor, favorTier, oneTierFloor } from './tiers.js';
import { ensureTroubleChecks } from './trouble.js';

/** Event: a holder's favor moved into another tier. */
export const FAVOR_TIER_CHANGED_EVENT = 'favor-tier-changed';
/** Event: the combined favor of the Commander's people moved into another tier. */
export const COMBINED_FAVOR_TIER_CHANGED_EVENT = 'combined-favor-tier-changed';

const NONE: CommanderFavor = { holders: {}, log: [] };

/** A Commander's favor records and log (none before the Commander starts). */
export function favorOf(state: GalaxyState, commanderId: string): CommanderFavor {
  return Object.hasOwn(state.favor, commanderId)
    ? (state.favor[commanderId] as CommanderFavor)
    : NONE;
}

/** The Commander's favor with a holder at `now`, or null if they have none with it. */
export function favorWith(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  now: number,
): number | null {
  const record = favorOf(state, commanderId).holders[holderId];
  return record === undefined ? null : favorValue(record, now);
}

/** Each of the Commander's internal factions' influence, as fractions summing to 1 (0079 63c). */
export function factionInfluence(
  state: GalaxyState,
  commanderId: string,
): Readonly<Record<string, number>> {
  const favor = favorOf(state, commanderId);
  // The underground weighs its remaining share (AR-0123).
  const scale = favor.underground === undefined ? {} : { 'ari-loyalists': favor.underground.share };
  return influenceWeights(favor.holders, factionPopulation(state, commanderId), scale);
}

/**
 * The combined favor of the Commander's people at `now`, or null without internal factions. This,
 * and no single faction's favor, is what can end the game (0079 63d, 0082).
 */
export function peopleFavor(state: GalaxyState, commanderId: string, now: number): number | null {
  const { holders } = favorOf(state, commanderId);
  return combinedFavor(factionInfluence(state, commanderId), (id) =>
    favorValue(holders[id] as FavorRecord, now),
  );
}

/**
 * Brings the Commander's collapse stage up to date with their combined favor at `now` (AR-0126),
 * with its warning events. Called after anything that can move combined favor.
 */
export function refreshCollapse(
  state: GalaxyState,
  commanderId: string,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  if (!Object.hasOwn(state.favor, commanderId)) return { state, events: [] };
  return updateCollapse(state, commanderId, peopleFavor(state, commanderId, now), now);
}

const withFavor = (state: GalaxyState, commanderId: string, favor: CommanderFavor) => ({
  ...state,
  favor: { ...state.favor, [commanderId]: favor },
});

/**
 * Gives the Commander favor with a new holder (a faction appearing, first contact). A holder they
 * already have keeps its record.
 */
export function addFavorHolder(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  kind: FavorHolderKind,
  value: number,
  now: number,
): GalaxyState {
  const favor = favorOf(state, commanderId);
  if (Object.hasOwn(favor.holders, holderId)) return state;
  return withFavor(state, commanderId, {
    ...favor,
    holders: { ...favor.holders, [holderId]: { kind, value: clampFavor(value), setAt: now } },
  });
}

/** One holder's change in a favor event. */
export interface FavorChange {
  readonly holderId: string;
  readonly delta: number;
  /** For a ripple, the holder whose change caused it (AR-0120); logged as its own line. */
  readonly via?: string;
}

export interface FavorChangeOptions {
  readonly source: FavorSource;
  /** A reason code the UI turns into words. */
  readonly reason: string;
  /** Server time (epoch ms). */
  readonly now: number;
  /** For ripples, the holder whose change caused them, unless a change names its own. */
  readonly via?: string;
}

export interface FavorChanged {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
  /** Each holder's change as made, after the caps. */
  readonly applied: Readonly<Record<string, number>>;
}

/** Keeps the scaled total from dipping below its floor through rounding. */
const SCALE_MARGIN = 1e-9;

/**
 * Applies one event's favor changes for a Commander: the one-tier caps, the 0–100 limits, the log
 * and the tier-change events. Throws for a holder the Commander has no favor with.
 */
export function applyFavorChanges(
  state: GalaxyState,
  commanderId: string,
  changes: readonly FavorChange[],
  options: FavorChangeOptions,
): FavorChanged {
  const { source, reason, now, via } = options;
  const favor = favorOf(state, commanderId);
  const requested = new Map<string, number>();
  // Each holder's changes by cause: the direct change (no via) and each ripple's source.
  const parts = new Map<string, Map<string | undefined, number>>();
  for (const change of changes) {
    const { holderId, delta } = change;
    if (!Object.hasOwn(favor.holders, holderId)) {
      throw new Error(`${commanderId} has no favor with "${holderId}".`);
    }
    requested.set(holderId, (requested.get(holderId) ?? 0) + delta);
    const cause = change.via ?? via;
    const byCause = parts.get(holderId) ?? new Map<string | undefined, number>();
    byCause.set(cause, (byCause.get(cause) ?? 0) + delta);
    parts.set(holderId, byCause);
  }
  if (requested.size === 0) return { state, events: [], applied: {} };

  const before = (id: string) => favorValue(favor.holders[id] as FavorRecord, now);
  const isFaction = (id: string) => favor.holders[id]?.kind === 'internal-faction';

  const weights = factionInfluence(state, commanderId);
  const combinedBefore = combinedFavor(weights, before);

  /** Each holder's change after the caps; with `floored`, the offline floor too (AR-0125). */
  const capped = (floored: boolean): Map<string, number> => {
    const made = new Map<string, number>();
    // Within 0–100, and for internal factions, at most one tier down.
    for (const [id, delta] of requested) {
      const value = before(id);
      let target = clampFavor(value + delta);
      if (isFaction(id) && delta < 0) {
        target = Math.max(target, oneTierFloor(value));
        // Away, ambient losses stop at the faction floor (never lowering one already below).
        if (floored) target = Math.max(target, Math.min(value, OFFLINE_FLOORS.faction));
      }
      // A.R.I. after defection never rises (0099 F1, 0080).
      if (favor.holders[id]?.ariDefected === true) target = Math.min(target, value);
      made.set(id, target - value);
    }
    // The combined total drops at most one tier (and, away, not below its offline floor): scale
    // the factions' losses down together.
    if (combinedBefore !== null) {
      let gains = 0;
      let losses = 0;
      for (const [id, d] of made) {
        const w = weights[id] ?? 0;
        if (d > 0) gains += w * d;
        else losses += w * d;
      }
      let floor = oneTierFloor(combinedBefore);
      if (floored) floor = Math.max(floor, Math.min(combinedBefore, OFFLINE_FLOORS.combined));
      if (losses < 0 && combinedBefore + gains + losses < floor) {
        const k = Math.max(0, (floor - combinedBefore - gains) / losses - SCALE_MARGIN);
        for (const [id, d] of made) if (isFaction(id) && d < 0) made.set(id, d * k);
      }
    }
    return made;
  };

  // The offline floor holds back ambient losses while the Commander is away (AR-0125).
  const floored = source === 'ambient' && offlineFloorApplies(state, commanderId, now);
  const applied = capped(floored);
  const heldBack = floored
    ? [...capped(false)].flatMap(([id, d]) => {
        const held = (applied.get(id) as number) - d;
        return held > SCALE_MARGIN ? [{ holderId: id, held }] : [];
      })
    : [];

  const holders: Record<string, FavorRecord> = { ...favor.holders };
  const entries: FavorLogEntry[] = [];
  const events: EventInput[] = [];
  for (const [id, d] of applied) {
    const record = favorRecordAt(favor.holders[id] as FavorRecord, now);
    const from = record.value;
    const value = clampFavor(from + d);
    holders[id] = { ...record, value };
    // One log line per cause; a capped change is shared among its causes in proportion.
    const total = requested.get(id) as number;
    const made = value - from;
    for (const [cause, part] of parts.get(id) as Map<string | undefined, number>) {
      entries.push({
        at: now,
        holderId: id,
        source,
        reason,
        requested: part,
        applied: total === 0 ? 0 : (made * part) / total,
        value,
        ...(cause === undefined ? {} : { via: cause }),
      });
    }
    const fromTier = favorTier(from);
    const toTier = favorTier(value);
    if (fromTier !== toTier) {
      events.push({
        kind: FAVOR_TIER_CHANGED_EVENT,
        commanderId,
        data: { holderId: id, holderKind: record.kind, from: fromTier, to: toTier },
      });
    }
  }
  if (combinedBefore !== null) {
    const after = combinedFavor(weights, (id) => favorValue(holders[id] as FavorRecord, now));
    const fromTier = favorTier(combinedBefore);
    const toTier = favorTier(after as number);
    if (fromTier !== toTier) {
      events.push({
        kind: COMBINED_FAVOR_TIER_CHANGED_EVENT,
        commanderId,
        data: { from: fromTier, to: toTier },
      });
    }
  }
  if (heldBack.length > 0) {
    events.push({
      kind: FAVOR_HELD_BACK_EVENT,
      commanderId,
      data: { reason, holders: heldBack.map((h) => h.holderId) },
    });
  }
  const log = [...favor.log, ...entries].slice(-FAVOR_LOG_LENGTH);
  // A faction now Hated starts its severe event checks (AR-0122); the collapse stage follows the
  // new combined favor (AR-0126).
  const collapse = refreshCollapse(
    ensureTroubleChecks(
      withFavor(state, commanderId, { ...favor, holders, log }),
      commanderId,
      now,
    ),
    commanderId,
    now,
  );
  return {
    state: collapse.state,
    events: [...events, ...collapse.events],
    applied: Object.fromEntries(
      [...applied].map(([id]) => [id, (holders[id] as FavorRecord).value - before(id)]),
    ),
  };
}

/** Changes the Commander's favor with one holder: `applyFavorChanges` for a single change. */
export function changeFavor(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  delta: number,
  options: FavorChangeOptions,
): FavorChanged {
  return applyFavorChanges(state, commanderId, [{ holderId, delta }], options);
}

/** Moves a holder's rest point by `by` until `until` (a purge, AR-0123). */
export function shiftRestPoint(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  shift: { readonly by: number; readonly until: number },
  now: number,
): GalaxyState {
  const favor = favorOf(state, commanderId);
  const record = favor.holders[holderId];
  if (record === undefined) throw new Error(`${commanderId} has no favor with "${holderId}".`);
  return withFavor(state, commanderId, {
    ...favor,
    holders: { ...favor.holders, [holderId]: withRestShift(record, shift, now) },
  });
}

/**
 * Marks the Commander's A.R.I. favor as after defection (E26; 0080): from `now` it no longer fades
 * and never rises.
 */
export function markAriDefected(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  const favor = favorOf(state, commanderId);
  const record = favor.holders[ARI_HOLDER];
  if (record === undefined) throw new Error(`${commanderId} has no favor with A.R.I.`);
  return withFavor(state, commanderId, {
    ...favor,
    holders: {
      ...favor.holders,
      [ARI_HOLDER]: { ...favorRecordAt(record, now), ariDefected: true },
    },
  });
}
