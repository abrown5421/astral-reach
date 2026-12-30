// Ripples and opinions (AR-0120; 0029 §2, 0033 59c, 0034, 0099 F3, F5). Holders hold opinions of
// each other, from −1 (enemy) to +1 (friend). A favor change of Δ with holder A ripples to every
// other holder B the Commander has met (has favor with) by Δ × 25% × B's opinion of A. Ripples go
// one hop: they never ripple again. They join the same event as the change that caused them, so the
// one-tier caps cover the whole event, and they keep its source.
//
// Through a Commander (0034): a chosen action that helps or harms Commander B changes the actor's
// favor with each Enclave they know by Δ × 12.5% × that Enclave's opinion of B. An Enclave's
// opinion of a Commander is that Commander's own favor with it. Only the actor's chosen actions
// count (64b): callers pass only those, so nothing another Commander does shifts the actor's favor.
// Before acting, the actor can see how the Enclaves they know regard B, by tier only (64c).

import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import {
  applyFavorChanges,
  favorOf,
  favorWith,
  type FavorChange,
  type FavorChanged,
  type FavorChangeOptions,
} from './change.js';
import { favorTier, type FavorTier } from './tiers.js';

/** B's opinion of A, −1 to +1, or null when this source has none. */
export type OpinionSource = (
  state: GalaxyState,
  commanderId: string,
  of: string,
  about: string,
  now: number,
) => number | null;

/** Where opinions come from: the first source with an opinion wins; none means indifferent (0). */
export interface FavorOpinions {
  readonly sources: readonly OpinionSource[];
}

/** B's opinion of A, from the first source that has one (0 when none does). */
export function opinionOf(
  opinions: FavorOpinions,
  state: GalaxyState,
  commanderId: string,
  of: string,
  about: string,
  now: number,
): number {
  if (of === about) return 0;
  for (const source of opinions.sources) {
    const opinion = source(state, commanderId, of, about, now);
    if (opinion !== null) return Math.max(-1, Math.min(1, opinion));
  }
  return 0;
}

/** The internal factions that pull against each other (0079). */
export const RIVAL_FACTIONS: readonly (readonly [string, string])[] = [
  ['guard', 'exchange'],
  ['academy', 'remembrance'],
  ['ari-loyalists', 'crew'],
  ['guilds', 'colonists'],
];

/** Internal factions' opinions of each other: rivals pull against each other; others don't mind. */
export const INTERNAL_FACTION_OPINIONS: OpinionSource = (_state, _commanderId, of, about) =>
  RIVAL_FACTIONS.some(([x, y]) => (x === of && y === about) || (x === about && y === of))
    ? tuning.favor.rivalOpinion.value
    : null;

/** A seeded opinion as a percent (0 hatred, 100 love; E08) on the −1 to +1 scale. */
export const percentOpinion = (percent: number): number =>
  Math.max(-1, Math.min(1, (percent - 50) / 50));

/** How the seeded life (E08) answers opinions, as percents (null: none known). */
export interface SeededOpinions {
  /** Enclave B's opinion of Enclave A at `now`, from the seeded history. */
  readonly enclaveOf: (of: string, about: string, now: number) => number | null;
  /** An Enclave's opinion of A.R.I. */
  readonly ariOf: (enclaveId: string) => number | null;
}

/**
 * An opinion source for Enclave holders, reading the seeded life (E08). Enclave holder IDs are the
 * Enclaves' own IDs (`enclave-N`). E13 wires it in when Enclaves become holders at first contact.
 */
export function enclaveOpinionSource(seeded: SeededOpinions): OpinionSource {
  return (state, commanderId, of, about, now) => {
    const holders = favorOf(state, commanderId).holders;
    if (holders[of]?.kind !== 'enclave') return null;
    const about_ = holders[about]?.kind;
    const percent =
      about_ === 'enclave'
        ? seeded.enclaveOf(of, about, now)
        : about_ === 'ari'
          ? seeded.ariOf(of)
          : null;
    return percent === null ? null : percentOpinion(percent);
  };
}

/** The game's opinion sources. E13 adds the seeded Enclave opinions; E27 NPC opinion shifts. */
export const FAVOR_OPINIONS: FavorOpinions = Object.freeze({
  sources: Object.freeze([INTERNAL_FACTION_OPINIONS]),
});

/** These opinions with more sources ahead of the existing ones. */
export function withOpinionSources(
  opinions: FavorOpinions,
  sources: readonly OpinionSource[],
): FavorOpinions {
  return Object.freeze({ sources: Object.freeze([...sources, ...opinions.sources]) });
}

/**
 * The one-hop ripples of `direct`: for each change of Δ with A, Δ × 25% × B's opinion of A for every
 * other holder B the Commander has favor with. Ripples of ripples are never made.
 */
export function rippleChanges(
  state: GalaxyState,
  commanderId: string,
  direct: readonly FavorChange[],
  opinions: FavorOpinions,
  now: number,
): FavorChange[] {
  const share = tuning.favor.rippleShare.value;
  const holders = Object.keys(favorOf(state, commanderId).holders);
  const ripples: FavorChange[] = [];
  for (const { holderId: about, delta } of direct) {
    for (const of of holders) {
      const opinion = opinionOf(opinions, state, commanderId, of, about, now);
      if (opinion !== 0 && delta !== 0) {
        ripples.push({ holderId: of, delta: delta * share * opinion, via: about });
      }
    }
  }
  return ripples;
}

/** Applies `direct` and its ripples as one event (one set of caps, one source). */
export function changeFavorWithRipples(
  state: GalaxyState,
  commanderId: string,
  direct: readonly FavorChange[],
  options: FavorChangeOptions,
  opinions: FavorOpinions = FAVOR_OPINIONS,
): FavorChanged {
  const ripples = rippleChanges(state, commanderId, direct, opinions, options.now);
  return applyFavorChanges(state, commanderId, [...direct, ...ripples], options);
}

/** An Enclave's opinion of a Commander: that Commander's own favor with it (0034), −1 to +1. */
function enclaveOpinionOfCommander(
  state: GalaxyState,
  enclaveId: string,
  commanderId: string,
  now: number,
): number | null {
  const favor = favorWith(state, commanderId, enclaveId, now);
  return favor === null ? null : percentOpinion(favor);
}

/**
 * A chosen action by `commanderId` that helps (Δ > 0) or harms (Δ < 0) Commander `otherId` ripples
 * through the Enclaves the actor knows, at 12.5% of Δ times each Enclave's opinion of the other
 * Commander. Enclaves that don't know the other Commander have no opinion of them. Only the
 * actor's favor changes.
 */
export function rippleThroughCommander(
  state: GalaxyState,
  commanderId: string,
  otherId: string,
  delta: number,
  options: FavorChangeOptions,
): FavorChanged {
  if (otherId === commanderId) throw new Error('A Commander can’t ripple through themselves.');
  const share = tuning.favor.commanderRippleShare.value;
  const changes: FavorChange[] = [];
  for (const [holderId, record] of Object.entries(favorOf(state, commanderId).holders)) {
    if (record.kind !== 'enclave') continue;
    const opinion = enclaveOpinionOfCommander(state, holderId, otherId, options.now);
    if (opinion !== null && opinion !== 0) {
      changes.push({ holderId, delta: delta * share * opinion });
    }
  }
  return applyFavorChanges(state, commanderId, changes, options);
}

/**
 * How the Enclaves `viewerId` knows regard Commander `otherId`, by tier only (0034 64c), so the
 * viewer can see the ripple coming. Enclaves that don't know the other Commander are left out.
 */
export function commanderStandingPreview(
  state: GalaxyState,
  viewerId: string,
  otherId: string,
  now: number,
): { readonly holderId: string; readonly tier: FavorTier }[] {
  return Object.entries(favorOf(state, viewerId).holders)
    .filter(([, record]) => record.kind === 'enclave')
    .flatMap(([holderId]) => {
      const favor = favorWith(state, otherId, holderId, now);
      return favor === null ? [] : [{ holderId, tier: favorTier(favor) }];
    })
    .sort((a, b) => a.holderId.localeCompare(b.holderId));
}
