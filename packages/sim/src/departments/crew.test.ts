// Crew and transfers (AR-0105; 0055 46d, 0062 92a).

import { describe, expect, it } from 'vitest';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  standInWorld,
  T0,
  withCrew,
} from '../testing/departments-kit.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewFor } from '../views/index.js';
import {
  addTrainedCrew,
  departmentsOf,
  removeCrew,
  returnCrew,
  tasksOf,
  transfersOf,
  type DepartmentId,
} from './index.js';

const world = standInWorld();
const TRANSFER = toRealMs(tuning.departments.crewTransferTime.value);

const crewOf = (state: Parameters<typeof departmentsOf>[0], id: DepartmentId): number =>
  departmentsOf(state, 'a')?.[id].crew ?? -1;

const transfer = (from: DepartmentId, to: DepartmentId, count: number) => ({
  type: 'transfer-crew',
  from,
  to,
  count,
});

describe('crew transfers (AR-0105)', () => {
  it('take the crew out at once and deliver them after the transfer time', () => {
    const state = departmentsGalaxy('transfer');
    const sent = must(world, state, transfer('admin', 'science', 4), T0);
    expect(crewOf(sent.state, 'admin')).toBe(6);
    expect(crewOf(sent.state, 'science')).toBe(10); // in transfer: counted for neither
    expect(transfersOf(sent.state, 'a')).toEqual([
      { from: 'admin', to: 'science', count: 4, arrivesAt: T0 + TRANSFER },
    ]);
    expect(sent.events.map((e) => [e.kind, e.data])).toEqual([
      [
        'crew-transfer-started',
        { from: 'admin', to: 'science', count: 4, arrivesAt: T0 + TRANSFER },
      ],
    ]);

    const early = advance(world, sent.state, T0 + TRANSFER - 1);
    expect(crewOf(early.state, 'science')).toBe(10);
    const arrived = advance(world, early.state, T0 + TRANSFER);
    expect(crewOf(arrived.state, 'science')).toBe(14);
    expect(transfersOf(arrived.state, 'a')).toEqual([]);
    expect(arrived.events.map((e) => e.kind)).toEqual(['crew-transfer-arrived']);
  });

  it('take about 12 real minutes (Q118)', () => {
    expect(tuning.departments.crewTransferTime.source).toEqual({ question: 'Q118' });
    expect(TRANSFER).toBeGreaterThan(10 * 60_000);
    expect(TRANSFER).toBeLessThan(15 * 60_000);
  });

  it('can empty a department, which still runs a slot at minimum speed', () => {
    let state = departmentsGalaxy('empty');
    state = must(world, state, transfer('science', 'tactical', 10), T0).state;
    expect(crewOf(state, 'science')).toBe(0);
    const started = must(world, state, { type: 'start-task', kind: 'survey' }, T0 + 1);
    expect(tasksOf(started.state, 'a').running[0]?.breakdown.crew).toBe(
      tuning.departments.crewFactorBounds.value[1],
    );
  });

  it('refuse moving more crew than there are, the same department, or a locked one', () => {
    const state = departmentsGalaxy('refuse');
    const cases: [unknown, string, string][] = [
      [transfer('admin', 'science', 11), 'NOT_ALLOWED', 'Admin has only 10 crew to move.'],
      [transfer('admin', 'admin', 1), 'VALIDATION', 'Choose two different departments.'],
      [transfer('admin', 'farming', 1), 'NOT_ALLOWED', "Farming isn't open yet."],
      [transfer('admin', 'science', 0), 'VALIDATION', 'Invalid transfer-crew command.'],
    ];
    for (const [command, code, message] of cases) {
      const sent = send(world, state, command, T0);
      expect(sent.ok ? 'ok' : [sent.rejection.code, sent.rejection.message]).toEqual([
        code,
        message,
      ]);
    }
  });

  it("don't change running tasks' durations", () => {
    let state = must(
      world,
      departmentsGalaxy('running'),
      { type: 'start-task', kind: 'survey' },
      T0,
    ).state;
    const before = tasksOf(state, 'a').running[0];
    state = must(world, state, transfer('science', 'admin', 9), T0 + 1).state;
    expect(tasksOf(state, 'a').running[0]).toEqual(before);
  });

  it('show in the view with the crew in transfer', () => {
    const rules = gameRules({ dev: false });
    const state = must(
      world,
      departmentsGalaxy('view'),
      transfer('hunting', 'medical', 3),
      T0,
    ).state;
    const result = viewFor(state, 'a', T0 + 1, rules.views);
    if (!result.ok) throw new Error(result.error.message);
    const part = result.view.parts['departments'] as {
      crewTotal: number;
      crewInTransfer: number;
      transfers: unknown[];
    };
    expect(part.crewTotal).toBe(87);
    expect(part.crewInTransfer).toBe(3);
    expect(part.transfers).toEqual([
      { from: 'hunting', to: 'medical', count: 3, arrivesAt: T0 + TRANSFER },
    ]);
  });
});

describe('losses, recoveries and trained crew (AR-0105)', () => {
  it('remove crew, never below zero', () => {
    const state = departmentsGalaxy('losses');
    const lost = removeCrew(state, 'a', 'tactical', 4);
    expect(lost.removed).toBe(4);
    expect(crewOf(lost.state, 'tactical')).toBe(6);
    const wiped = removeCrew(lost.state, 'a', 'tactical', 50);
    expect(wiped.removed).toBe(6);
    expect(crewOf(wiped.state, 'tactical')).toBe(0);
    expect(removeCrew(wiped.state, 'a', 'tactical', 1).removed).toBe(0);
  });

  it('return recovered crew and add trained crew', () => {
    let state = withCrew(departmentsGalaxy('recover'), 'a', 'medical', 0);
    state = returnCrew(state, 'a', 'medical', 3);
    expect(crewOf(state, 'medical')).toBe(3);
    state = addTrainedCrew(state, 'a', 'medical', 2);
    expect(crewOf(state, 'medical')).toBe(5);
  });

  it('leave an unknown Commander alone', () => {
    const state = departmentsGalaxy('nobody');
    expect(returnCrew(state, 'zed', 'admin', 3)).toBe(state);
    expect(removeCrew(state, 'zed', 'admin', 3)).toEqual({ state, removed: 0 });
  });
});
