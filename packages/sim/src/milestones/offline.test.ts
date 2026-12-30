// Milestones across long offline gaps (AR-0117): several earned at once while away are awarded in
// order and queue in order, the same however catch-up is sliced; and nothing removes one, not
// losing the facts that earned it, nor neglect decay over weeks.

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { milestoneEventQueue, milestonesOf } from './index.js';

const rules = gameRules({ dev: true });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

function act(state: GalaxyState, action: Record<string, unknown>, now = T0): GalaxyState {
  const result = applyAction(DEV_ACTIONS, state, action, { now });
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}

const ALL_FLAGS = {
  arrivalSystemMapped: true,
  homeWorldFounded: true,
  firstWaveAwake: true,
  firstHarvest: true,
};

/** Expedition at T0, a 60-game-day Science drill running, and the facts for 2–5 set while away. */
function away(): GalaxyState {
  let state = departmentsGalaxy('milestones-offline');
  state = must(
    world,
    state,
    {
      type: 'start-task',
      kind: 'dev-drill-science',
      params: { gameDays: 60 },
    },
    T0,
  ).state;
  return act(state, {
    type: 'set-dev-milestone-facts',
    commanderId: 'a',
    flags: ALL_FLAGS,
    population: 500,
  });
}

const awarded = (state: GalaxyState) => milestonesOf(state, 'a').awarded;

describe('milestones while offline (AR-0117)', () => {
  it('awards several at once in a long gap, in order, and queues them in order', () => {
    const start = away();
    expect(awarded(start).map((m) => m.number)).toEqual([1]);
    const back = advance(world, start, T0 + 3 * MS_PER_DAY);
    const numbers = awarded(back.state).map((m) => m.number);
    expect(numbers).toEqual([1, 2, 3, 4, 5]);
    // All four came at the first check after the facts held: one timer, one time.
    const times = new Set(
      awarded(back.state)
        .slice(1)
        .map((m) => m.at),
    );
    expect(times.size).toBe(1);
    const [at] = [...times];
    expect(at).toBeGreaterThan(T0);
    expect(at).toBeLessThanOrEqual(T0 + 3 * MS_PER_DAY);
    expect(
      back.events.filter((e) => e.kind === 'milestone-awarded').map((e) => e.data),
    ).toMatchObject([2, 3, 4, 5].map((number) => ({ number })));
    expect(milestoneEventQueue(back.state, 'a').map((m) => m.number)).toEqual([1, 2, 3, 4, 5]);
  });

  it('gives the same awards in one advance as in hourly steps', () => {
    const end = T0 + 3 * MS_PER_DAY;
    const once = advance(world, away(), end).state;
    let stepped = away();
    for (let t = T0 + MS_PER_HOUR; t <= end; t += MS_PER_HOUR)
      stepped = advance(world, stepped, t).state;
    expect(awarded(stepped)).toEqual(awarded(once));
  });
});

describe('milestones are never lost (AR-0117, 49c)', () => {
  it('keeps every award when the facts that earned them are gone', () => {
    let state = advance(world, away(), T0 + 3 * MS_PER_DAY).state;
    const before = awarded(state);
    state = act(
      state,
      {
        type: 'set-dev-milestone-facts',
        commanderId: 'a',
        flags: {
          arrivalSystemMapped: false,
          homeWorldFounded: false,
          firstWaveAwake: false,
          firstHarvest: false,
        },
        population: 0,
        holdings: 0,
      },
      T0 + 3 * MS_PER_DAY,
    );
    // Commands and timers keep checking; nothing is taken back.
    state = must(
      world,
      state,
      {
        type: 'start-task',
        kind: 'dev-drill-science',
        params: { gameDays: 5 },
      },
      T0 + 3 * MS_PER_DAY,
    ).state;
    state = advance(world, state, T0 + 10 * MS_PER_DAY).state;
    expect(awarded(state)).toEqual(before);
  });

  it('keeps every award when holdings are lost', () => {
    let state = act(departmentsGalaxy('milestones-holdings'), {
      type: 'grant-dev-milestone',
      commanderId: 'a',
      number: 10,
    });
    state = act(state, { type: 'set-dev-milestone-facts', commanderId: 'a', holdings: 4 });
    state = act(state, { type: 'set-dev-milestone-facts', commanderId: 'a', holdings: 0 });
    state = advance(world, state, T0 + 2 * MS_PER_DAY).state;
    expect(awarded(state).map((m) => m.number)).toEqual(
      Array.from({ length: 10 }, (_, i) => i + 1),
    );
  });

  it('keeps every award through weeks of neglect decay', () => {
    let state = act(departmentsGalaxy('milestones-neglect'), {
      type: 'grant-dev-milestone',
      commanderId: 'a',
      number: 7,
    });
    const before = awarded(state);
    expect(state.timers.some((t) => t.kind === 'neglect-decay')).toBe(true);
    state = advance(world, state, T0 + 42 * MS_PER_DAY).state;
    expect(awarded(state)).toEqual(before);
  });
});
