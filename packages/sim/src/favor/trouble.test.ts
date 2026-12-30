// Faction trouble (AR-0122; 0079 63d, 63g, 0099 F5): modifiers by tier, severe events only at
// Hated on a seeded timer, and at most one per faction while the Commander is away.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import {
  advance,
  departmentsGalaxy,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameRules } from '../rules/index.js';
import { MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  applyFavorChanges,
  emergeFaction,
  FACTION_SEVERE_EVENT,
  FACTION_TROUBLE,
  FACTION_TROUBLE_TIMER,
  favorWith,
  INTERNAL_FACTION_TYPES,
  troubleModifier,
  troubleStrength,
} from './index.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const CHECK = toRealMs(tuning.favor.severeEventCheckEvery.value);

/** Sets favor with holders to exact values (several steps, as the one-tier cap requires). */
function setFavor(state: GalaxyState, values: Record<string, number>, now = T0): GalaxyState {
  let next = state;
  for (let i = 0; i < 8; i++) {
    const changes = Object.entries(values).map(([holderId, target]) => ({
      holderId,
      delta: target - (favorWith(next, 'a', holderId, now) as number),
    }));
    next = applyFavorChanges(next, 'a', changes, {
      source: 'deliberate',
      reason: 'test',
      now,
    }).state;
  }
  return next;
}

/** Commander a with the Guilds; their favor and the Crew's set, the Loyalists high to hold the total. */
function withGuilds(guilds: number, crew = 60, seedText = 'trouble'): GalaxyState {
  const state = emergeFaction(departmentsGalaxy(seedText), 'a', 'first-industrial-jobs', T0).state;
  return setFavor(state, { guilds, crew, 'ari-loyalists': 90 });
}

const severe = (events: readonly { kind: string; data?: unknown }[]) =>
  events.filter((e) => e.kind === FACTION_SEVERE_EVENT);

describe('trouble modifiers (0099 F5)', () => {
  it('match each tier, in the faction’s own area', () => {
    expect(['allied', 'friendly', 'neutral'].map((t) => troubleStrength(t as never))).toEqual([
      0, 0, 0,
    ]);
    expect(tuning.favor.troubleByTier.value).toEqual({
      unfriendly: 0.1,
      hostile: 0.25,
      hated: 0.4,
    });
    for (const [value, strength] of [
      [50, 0],
      [40, 0.1],
      [20, 0.25],
      [10, 0.4],
    ] as const) {
      const state = withGuilds(value);
      expect(favorWith(state, 'a', 'guilds', T0)).toBeCloseTo(value, 9);
      expect(troubleModifier(state, 'a', 'industry-output', T0).strength).toBe(strength);
      expect(troubleModifier(state, 'a', 'research', T0).strength).toBe(0);
    }
  });

  it('name every faction in trouble in an area, strongest first', () => {
    let state = departmentsGalaxy('holdings');
    state = emergeFaction(state, 'a', 'first-outside-holding', T0).state;
    state = emergeFaction(state, 'a', 'conquest', T0).state; // at 20: Hostile
    state = setFavor(state, { frontier: 40, 'ari-loyalists': 90 });
    expect(troubleModifier(state, 'a', 'holdings', T0)).toEqual({
      strength: 0.25,
      causes: [
        { holderId: 'conquered-1', tier: 'hostile', strength: 0.25 },
        { holderId: 'frontier', tier: 'unfriendly', strength: 0.1 },
      ],
    });
  });

  it('give every faction an area, and a severe event to those 0079 names', () => {
    for (const type of INTERNAL_FACTION_TYPES) expect(FACTION_TROUBLE[type].area).toBeTruthy();
    expect(INTERNAL_FACTION_TYPES.filter((t) => FACTION_TROUBLE[t].severe === null).sort()).toEqual(
      ['academy', 'colonists', 'exchange'],
    );
  });
});

describe('severe events (0099 F5)', () => {
  it('start checking only when a faction falls into Hated', () => {
    const hostile = withGuilds(20);
    expect(hostile.timers.filter((t) => t.kind === FACTION_TROUBLE_TIMER)).toHaveLength(0);
    const hated = withGuilds(10);
    expect(hated.timers.filter((t) => t.kind === FACTION_TROUBLE_TIMER)).toEqual([
      expect.objectContaining({ owner: 'a', payload: { holderId: 'guilds' } }),
    ]);
  });

  it('fire only at Hated, as seeded, the same however catch-up is sliced', () => {
    const hated = withGuilds(5);
    const end = T0 + 6 * MS_PER_HOUR; // before fading lifts the Guilds out of Hated
    const once = advance(world, hated, end);
    let sliced = hated;
    const slicedEvents = [];
    for (let t = T0 + MS_PER_HOUR; t <= end; t += MS_PER_HOUR) {
      const step = advance(world, sliced, t);
      sliced = step.state;
      slicedEvents.push(...step.events);
    }
    expect(severe(slicedEvents)).toEqual(severe(once.events));
    for (const e of severe(once.events)) {
      expect(e.data).toEqual({ holderId: 'guilds', factionType: 'guilds', severe: 'strike' });
    }
  });

  it('stop once the faction climbs out of Hated', () => {
    const hated = withGuilds(10);
    const raised = setFavor(hated, { guilds: 30 });
    const after = advance(world, raised, T0 + 30 * MS_PER_DAY);
    expect(severe(after.events)).toEqual([]);
    expect(after.state.timers.filter((t) => t.kind === FACTION_TROUBLE_TIMER)).toEqual([]);
  });

  it('fire at most once per faction over a long absence (0079 63g)', () => {
    // The Guilds held at Hated: the Loyalists and Crew keep the total up, and the checks run
    // often enough to roll many times while the Commander is away.
    const hated = withGuilds(1, 90);
    expect(CHECK).toBeLessThan(MS_PER_DAY);
    const away = advance(world, hated, T0 + 3 * MS_PER_DAY);
    const fired = severe(away.events);
    expect(fired.length).toBeLessThanOrEqual(1);
    // Over many seeds, a long absence never brings more than one, and some bring one.
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const count = severe(
        advance(world, withGuilds(1, 90, `away-${i}`), T0 + 3 * MS_PER_DAY).events,
      ).length;
      expect(count).toBeLessThanOrEqual(1);
      total += count;
    }
    expect(total).toBeGreaterThan(0);
  });
});
