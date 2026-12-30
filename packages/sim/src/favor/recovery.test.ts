// Recovery actions (AR-0127; 0082 56c, 0061, 0062): each applies its effects through the favor
// change API; Concessions are affordable in every state; Abdication resets combined favor to
// Unfriendly and ends the Crisis; the view previews each action's effects.

import { describe, expect, it } from 'vitest';
import { defineCommandRegistry } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  departmentsGalaxy,
  grantSupply,
  must,
  send,
  SUPPLY_INPUT,
  suppliesOf,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  AMNESTY_GRANTED_EVENT,
  applyFavorChanges,
  COLLAPSE_CRISIS_CLOSED_EVENT,
  COMMANDER_ABDICATED_EVENT,
  collapseOf,
  concessionModifier,
  CONCESSIONS_GRANTED_EVENT,
  emergeFaction,
  favorOf,
  favorWith,
  peopleFavor,
  recoveryCommands,
  recoveryOptions,
  RELIEF_SENT_EVENT,
  updateCollapse,
} from './index.js';
import { favorTier } from './tiers.js';

const rules = gameRules({ dev: false });
/** The game's rules, with relief able to hand out stand-in supplies. */
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: defineCommandRegistry([...recoveryCommands({ supplies: SUPPLY_INPUT })]),
  timerKinds: rules.timerKinds,
};
const production: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

/** Every internal faction changed by `delta`, deliberately. */
function shift(state: GalaxyState, delta: number, now = T0): GalaxyState {
  const changes = Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([holderId]) => ({ holderId, delta }));
  return applyFavorChanges(state, 'a', changes, { source: 'deliberate', reason: 'test', now })
    .state;
}

/** Commander a with the Crew, Loyalists, Guard and Colonists, dropped (a tier at a time) to `to`. */
function troubled(to: 'unrest' | 'rebellion' | 'crisis' | null): GalaxyState {
  let state = departmentsGalaxy('recovery');
  state = emergeFaction(state, 'a', 'first-defense-force', T0).state;
  state = emergeFaction(state, 'a', 'first-wave-woken', T0).state;
  for (let i = 0; i < 8 && (collapseOf(state, 'a')?.stage ?? null) !== to; i += 1) {
    state = shift(state, -100);
  }
  expect(collapseOf(state, 'a')?.stage ?? null).toBe(to);
  return state;
}

const stage = (state: GalaxyState) => collapseOf(state, 'a')?.stage ?? null;
const value = (state: GalaxyState, holderId: string) =>
  favorWith(state, 'a', holderId, T0) as number;

describe('concessions (0082 56c)', () => {
  it('raise a troubled faction, cost output while in force, and once at a time', () => {
    const state = troubled('unrest');
    expect(stage(state)).toBe('unrest');
    const holderId = recoveryOptions(state, 'a', T0).find(
      (o) => o.action === 'concessions' && o.available,
    )?.holderId as string;
    const before = value(state, holderId);
    const done = must(world, state, { type: 'grant-concessions', holderId }, T0);
    expect(value(done.state, holderId)).toBeCloseTo(before + tuning.favor.concessionGain.value);
    expect(done.events.map((e) => e.kind)).toContain(CONCESSIONS_GRANTED_EVENT);
    expect(concessionModifier(done.state, 'a', T0)).toBeCloseTo(
      1 - tuning.favor.concessionOutputCost.value,
    );
    const again = send(world, done.state, { type: 'grant-concessions', holderId }, T0);
    expect(again.ok ? null : again.rejection.code).toBe('CONFLICT');
    // In force for 10 game years (10 real days), then gone.
    expect(concessionModifier(done.state, 'a', T0 + 11 * MS_PER_DAY)).toBe(1);
  });

  it('are only for a faction at Unfriendly or worse', () => {
    const sent = send(world, troubled(null), { type: 'grant-concessions', holderId: 'crew' }, T0);
    expect(sent.ok ? null : sent.rejection.code).toBe('NOT_ALLOWED');
  });

  it('are affordable in every collapse stage, with nothing to spend', () => {
    for (const to of ['unrest', 'rebellion', 'crisis'] as const) {
      const state = troubled(to);
      const open = recoveryOptions(state, 'a', T0).filter(
        (o) => o.action === 'concessions' && o.available,
      );
      expect(open.length).toBeGreaterThan(0);
      for (const o of open) {
        must(production, state, { type: 'grant-concessions', holderId: o.holderId }, T0);
      }
    }
  });
});

describe('amnesty (0082 56c)', () => {
  it('raises the rebels and the Colonists, costs the Guard, once a game year', () => {
    const state = troubled('rebellion');
    expect(stage(state)).toBe('rebellion');
    const done = must(world, state, { type: 'grant-amnesty' }, T0);
    const gain = tuning.favor.amnestyGain.value;
    for (const id of ['crew', 'ari-loyalists', 'colonists']) {
      const rebel =
        favorTier(value(state, id)) === 'hostile' || favorTier(value(state, id)) === 'hated';
      const expected = rebel || id === 'colonists' ? value(state, id) + gain : value(state, id);
      expect(value(done.state, id)).toBeCloseTo(expected);
    }
    expect(favorTier(value(state, 'colonists'))).not.toBe('neutral');
    expect(value(done.state, 'guard')).toBeLessThan(value(state, 'guard'));
    expect(done.events.map((e) => e.kind)).toContain(AMNESTY_GRANTED_EVENT);
    const again = send(world, shift(done.state, -100), { type: 'grant-amnesty' }, T0);
    expect(again.ok ? null : again.rejection.code).toBe('CONFLICT');
  });

  it('needs rebels to pardon', () => {
    const sent = send(world, troubled('unrest'), { type: 'grant-amnesty' }, T0);
    expect(sent.ok ? null : sent.rejection.code).toBe('NOT_ALLOWED');
  });
});

describe('relief (0082 56c)', () => {
  it('hands out supplies for favor per unit, capped per faction', () => {
    const state = grantSupply(troubled('unrest'), 'a', 'food', 500, T0);
    const done = must(
      world,
      state,
      {
        type: 'send-relief',
        holderIds: ['crew', 'colonists'],
        input: { kind: 'supplies', id: 'food' },
        amount: 100,
      },
      T0,
    );
    // 100 × 0.1 shared by two: +5 each.
    expect(value(done.state, 'crew')).toBeCloseTo(value(state, 'crew') + 5);
    expect(value(done.state, 'colonists')).toBeCloseTo(value(state, 'colonists') + 5);
    expect(suppliesOf(done.state, 'a')['food']).toBe(400);
    expect(done.events.map((e) => e.kind)).toContain(RELIEF_SENT_EVENT);

    const big = must(
      world,
      state,
      {
        type: 'send-relief',
        holderIds: ['crew'],
        input: { kind: 'supplies', id: 'food' },
        amount: 500,
      },
      T0,
    );
    expect(value(big.state, 'crew')).toBeCloseTo(
      value(state, 'crew') + tuning.favor.reliefCapPerFaction.value,
    );
  });

  it('needs something to hand out', () => {
    const command = {
      type: 'send-relief',
      holderIds: ['crew'],
      input: { kind: 'supplies', id: 'food' },
      amount: 10,
    };
    const short = send(world, troubled('unrest'), command, T0);
    expect(short.ok ? null : short.rejection.code).toBe('NOT_ALLOWED');
    // Before materials exist (E15, E21) the game has nothing to hand out.
    const none = send(production, troubled('unrest'), command, T0);
    expect(none.ok ? null : none.rejection.code).toBe('NOT_ALLOWED');
  });
});

describe('abdication (0082 56c)', () => {
  it('is the last resort: only in a Crisis, and only once confirmed', () => {
    const early = send(world, troubled('rebellion'), { type: 'abdicate', confirm: true }, T0);
    expect(early.ok ? null : early.rejection.code).toBe('NOT_ALLOWED');
    const unconfirmed = send(world, troubled('crisis'), { type: 'abdicate' }, T0);
    expect(unconfirmed.ok ? null : unconfirmed.rejection.message).toContain('confirm');
  });

  it('resets combined favor to Unfriendly and ends the Crisis', () => {
    const state = troubled('crisis');
    expect(stage(state)).toBe('crisis');
    const done = must(production, state, { type: 'abdicate', confirm: true }, T0);
    expect(favorTier(peopleFavor(done.state, 'a', T0) as number)).toBe('unfriendly');
    const kinds = done.events.map((e) => e.kind);
    expect(kinds).toContain(COMMANDER_ABDICATED_EVENT);
    expect(kinds).toContain(COLLAPSE_CRISIS_CLOSED_EVENT);
    expect(stage(done.state)).toBe('unrest');
    expect(favorOf(done.state, 'a').recovery?.abdicatedAt).toBe(T0);
  });
});

describe('the recovery preview', () => {
  it('offers nothing without trouble', () => {
    expect(recoveryOptions(troubled(null), 'a', T0)).toEqual([]);
  });

  it('shows each action with its effects after the caps, as the command makes them', () => {
    const state = troubled('crisis');
    const options = recoveryOptions(state, 'a', T0);
    expect(options.map((o) => o.action)).toEqual([
      'concessions',
      'concessions',
      'concessions',
      'concessions',
      'amnesty',
      'relief',
      'abdication',
    ]);
    const abdication = options.find((o) => o.action === 'abdication');
    const done = must(production, state, { type: 'abdicate', confirm: true }, T0);
    for (const [id, delta] of Object.entries(abdication?.effects ?? {})) {
      expect(value(done.state, id)).toBeCloseTo(value(state, id) + delta);
    }
  });

  it('offers nothing, and refuses every action, once the civilization has fallen', () => {
    const state = troubled('crisis');
    const collapse = collapseOf(state, 'a');
    const fallen: GalaxyState = {
      ...state,
      favor: {
        ...state.favor,
        a: {
          ...favorOf(state, 'a'),
          collapse: { ...(collapse as NonNullable<typeof collapse>), fallenAt: T0 },
        },
      },
    };
    expect(recoveryOptions(fallen, 'a', T0)).toEqual([]);
    const sent = send(production, fallen, { type: 'abdicate', confirm: true }, T0);
    expect(sent.ok ? null : sent.rejection.code).toBe('NOT_ALLOWED');
    expect(updateCollapse(fallen, 'a', 90, T0).events).toEqual([]);
  });
});
