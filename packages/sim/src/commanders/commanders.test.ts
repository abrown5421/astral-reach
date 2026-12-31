// Adding Commanders (AR-0092) with stand-in starting parts: every part runs, starting rolls are
// seeded per Commander, and a used region is refused.

import { z } from 'zod';
import { MANIFEST_PART } from '../survival/part.js';
import { describe, expect, it } from 'vitest';
import { changesFor, defineChangeKinds, changeKind, recordChange } from '../changes/index.js';
import { DEPARTMENTS_PART } from '../departments/index.js';
import { FAVOR_PART } from '../favor/index.js';
import { NUTRILLIUM_PART } from '../nutrillium/index.js';
import {
  createGalaxyState,
  GalaxyStateSchema,
  type CommanderState,
  type GalaxyState,
} from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { gameRules } from '../rules/index.js';
import {
  addCommander,
  commanderSeed,
  COMMANDER_RECORD_PART,
  defineStartingParts,
  NEGLECT_WATCH_PART,
  nextCommanderId,
  placeCommanders,
  STARTING_PARTS,
  type StartingPart,
} from './index.js';

const T0 = 1_767_225_600_000;
const ACCOUNT_A = `account-${'a'.repeat(32)}`;
const ACCOUNT_B = `account-${'b'.repeat(32)}`;
const region = (regionIndex: number) => ({ regionIndex, arrivalSystemId: `sys-${regionIndex}` });

function galaxy(name = 'commanders'): GalaxyState {
  return createGalaxyState(rootSeed(name), 1, T0);
}

const KINDS = defineChangeKinds({
  'stand-in-roll': changeKind(z.object({ roll: z.number().int() }), (entity) => entity),
});

/** A stand-in part: records one seeded roll on the Commander's entity. */
function rollPart(id: string): StartingPart {
  return {
    id,
    apply: (state, { commanderId, rng, now }) => {
      const recorded = recordChange(
        state,
        {
          entity: `commander:${commanderId}`,
          kind: 'stand-in-roll',
          data: { roll: rng.nextInt(0, 1_000_000) },
        },
        now,
        KINDS,
      );
      if (!recorded.ok) throw new Error(recorded.error.message);
      return recorded.value.state;
    },
  };
}

const PARTS = defineStartingParts([rollPart('stand-in-a'), rollPart('stand-in-b')]);

/** The stand-in rolls a Commander got, in part order. */
function rollsOf(state: GalaxyState, commanderId: string): number[] {
  return changesFor(state, `commander:${commanderId}`).map(
    (change) => (change.data as { roll: number }).roll,
  );
}

describe('addCommander (AR-0092)', () => {
  it('adds a Commander with its account, region, status and times, and reports it', () => {
    const state = galaxy();
    const result = addCommander(state, { accountId: ACCOUNT_A, start: region(7), now: T0 + 9 });
    if (!result.ok) throw new Error(result.rejection.message);
    expect(result.commanderId).toBe(nextCommanderId(state));
    expect(result.commanderId).toBe('commander-0');
    expect(result.state.commanders['commander-0']).toEqual({
      id: 'commander-0',
      joinedAt: T0 + 9,
      status: 'active',
      accountId: ACCOUNT_A,
      start: region(7),
      lastActivityAt: T0 + 9,
      lastVisitAt: T0 + 9,
    });
    expect(result.events.map((e) => [e.kind, e.data, e.commanderId])).toEqual([
      ['commander-joined', { commanderId: 'commander-0', regionIndex: 7 }, 'commander-0'],
      // Starting is Expedition's requirement (AR-0112).
      [
        'milestone-awarded',
        { number: 1, id: 'expedition', name: 'Expedition', stage: 'vessel' },
        'commander-0',
      ],
    ]);
    expect(result.state.milestones['commander-0']).toEqual({
      awarded: [{ number: 1, at: T0 + 9 }],
      closed: 0,
    });
    expect(GalaxyStateSchema.safeParse(result.state).success).toBe(true);
    // Pure: the input is unchanged, and the sequence moved on.
    expect(state.commanders).toEqual({});
    expect(result.state.sequence).toBe(state.sequence + 22); // the Commander, its neglect timer, 9 heads and their departures, its food clock and cryo upkeep
  });

  it('skips a default ID a directly placed Commander already has', () => {
    const placed = placeCommanders(galaxy(), ['commander-0', 'commander-1'], T0);
    // Two Commanders, their neglect timers, 9 heads each with departure timers, food and cryo timers.
    expect(placed.sequence).toBe(44);
    const withGap = { ...placed, sequence: 0 };
    expect(nextCommanderId(withGap)).toBe('commander-2');
    const added = addCommander(withGap, { accountId: ACCOUNT_A, start: region(1), now: T0 });
    expect(added.ok && added.commanderId).toBe('commander-2');
  });

  it('gives every Commander every registered part’s state', () => {
    let state = galaxy();
    for (const [n, accountId] of [ACCOUNT_A, ACCOUNT_B].entries()) {
      const result = addCommander(state, { accountId, start: region(n + 1), now: T0 }, PARTS);
      if (!result.ok) throw new Error(result.rejection.message);
      state = result.state;
      expect(rollsOf(state, result.commanderId)).toHaveLength(2);
    }
    expect(Object.keys(state.commanders)).toHaveLength(2);
  });

  it('runs the Commander’s record first, then the parts in order', () => {
    expect(PARTS.parts.map((part) => part.id)).toEqual([
      'commander-record',
      'stand-in-a',
      'stand-in-b',
    ]);
    expect(STARTING_PARTS.parts).toEqual([
      COMMANDER_RECORD_PART,
      NEGLECT_WATCH_PART,
      DEPARTMENTS_PART,
      FAVOR_PART,
      NUTRILLIUM_PART,
      MANIFEST_PART,
    ]);
    expect(gameRules({ dev: false }).startingParts).toBe(STARTING_PARTS);
    expect(() => defineStartingParts([rollPart('commander-record')])).toThrow(/twice/);
    expect(() => defineStartingParts([rollPart('Bad_Id')])).toThrow(/Bad starting part/);
  });

  it('seeds starting rolls per Commander: the same Commander always rolls the same', () => {
    const add = (state: GalaxyState, commanderId: string) => {
      const result = addCommander(
        state,
        { commanderId, accountId: null, start: null, now: T0 },
        PARTS,
      );
      if (!result.ok) throw new Error(result.rejection.message);
      return result.state;
    };
    const once = rollsOf(add(galaxy(), 'commander-x'), 'commander-x');
    expect(rollsOf(add(galaxy(), 'commander-x'), 'commander-x')).toEqual(once);
    // Whenever it joins: the rolls come from its seed, not the galaxy's sequence.
    const later = add(add(galaxy(), 'commander-y'), 'commander-x');
    expect(rollsOf(later, 'commander-x')).toEqual(once);
    // Another Commander, or the same one in another galaxy, rolls differently.
    expect(rollsOf(later, 'commander-y')).not.toEqual(once);
    expect(rollsOf(add(galaxy('elsewhere'), 'commander-x'), 'commander-x')).not.toEqual(once);
    // Each part has its own stream.
    expect(once[0]).not.toBe(once[1]);
    expect(commanderSeed(galaxy(), 'commander-x')).toEqual(commanderSeed(galaxy(), 'commander-x'));
  });

  it('keeps every other part’s rolls when a part is added', () => {
    const add = (parts = PARTS) => {
      const result = addCommander(
        galaxy(),
        { commanderId: 'commander-x', accountId: null, start: null, now: T0 },
        parts,
      );
      if (!result.ok) throw new Error(result.rejection.message);
      return rollsOf(result.state, 'commander-x');
    };
    const more = defineStartingParts([
      rollPart('stand-in-a'),
      rollPart('stand-in-new'),
      rollPart('stand-in-b'),
    ]);
    const [a, b] = add();
    const [a2, , b2] = add(more);
    expect([a2, b2]).toEqual([a, b]);
  });

  it('refuses a region that’s already used', () => {
    const first = addCommander(galaxy(), { accountId: ACCOUNT_A, start: region(3), now: T0 });
    if (!first.ok) throw new Error(first.rejection.message);
    const second = addCommander(first.state, { accountId: ACCOUNT_B, start: region(3), now: T0 });
    expect(second.ok ? 'ok' : second.rejection).toEqual({
      code: 'CONFLICT',
      message: 'Starting region 3 is already taken.',
    });
    const elsewhere = addCommander(first.state, {
      accountId: ACCOUNT_B,
      start: region(4),
      now: T0,
    });
    expect(elsewhere.ok).toBe(true);
  });

  it('refuses a second Commander for the same account, or a repeated ID', () => {
    const first = addCommander(galaxy(), { accountId: ACCOUNT_A, start: region(1), now: T0 });
    if (!first.ok) throw new Error(first.rejection.message);
    const again = addCommander(first.state, { accountId: ACCOUNT_A, start: region(2), now: T0 });
    expect(again.ok ? 'ok' : again.rejection.code).toBe('CONFLICT');
    const sameId = addCommander(first.state, {
      commanderId: first.commanderId,
      accountId: null,
      start: null,
      now: T0,
    });
    expect(sameId.ok ? 'ok' : sameId.rejection.code).toBe('CONFLICT');
  });

  it('lets a player whose game there is over rejoin in a fresh region (0082 56f)', () => {
    const first = addCommander(galaxy(), { accountId: ACCOUNT_A, start: region(1), now: T0 });
    if (!first.ok) throw new Error(first.rejection.message);
    const old = first.state.commanders[first.commanderId] as CommanderState;
    const over: GalaxyState = {
      ...first.state,
      commanders: {
        ...first.state.commanders,
        [first.commanderId]: {
          ...old,
          ended: { at: T0, fate: 'fallen', civilizationId: 'civilization-1' },
        },
      },
    };
    const sameRegion = addCommander(over, { accountId: ACCOUNT_A, start: region(1), now: T0 });
    expect(sameRegion.ok ? 'ok' : sameRegion.rejection.code).toBe('CONFLICT');
    const rejoined = addCommander(over, { accountId: ACCOUNT_A, start: region(2), now: T0 });
    expect(rejoined.ok && rejoined.commanderId).not.toBe(first.commanderId);
    expect(rejoined.ok).toBe(true);
  });

  it('refuses a part that breaks the state', () => {
    const broken = defineStartingParts([
      { id: 'broken', apply: (state) => ({ ...state, sequence: -1 }) },
    ]);
    const result = addCommander(galaxy(), { accountId: null, start: null, now: T0 }, broken);
    expect(result.ok ? 'ok' : result.rejection.code).toBe('HANDLER_ERROR');
  });

  it('places dev Commanders through every part', () => {
    const state = placeCommanders(galaxy(), ['commander-a', 'commander-b'], T0, PARTS);
    expect(Object.keys(state.commanders)).toEqual(['commander-a', 'commander-b']);
    expect(rollsOf(state, 'commander-a')).toHaveLength(2);
    expect(state.commanders['commander-a']?.start).toBeUndefined();
    expect(() => placeCommanders(state, ['commander-a'], T0)).toThrow(/Could not place/);
  });
});
