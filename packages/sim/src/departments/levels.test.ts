// Department levels (AR-0107; 0055 46e): raising a level is Engineering's task, needs a milestone
// (a stand-in cap until E11) and its structure's materials (stand-in inputs until E15, E21), and adds
// slots, speed and quality as soon as it completes.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { MILESTONE_LEVEL_HOOKS } from '../milestones/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  grantSupply,
  must,
  send,
  standInTask,
  standInWorld,
  STAND_IN_KINDS,
  suppliesOf,
  T0,
} from '../testing/departments-kit.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewFor } from '../views/index.js';
import {
  departmentQuality,
  departmentRisk,
  departmentsOf,
  headEffects,
  MAX_DEPARTMENT_LEVEL,
  NO_LEVEL_MILESTONES,
  PLACEHOLDER_LEVEL_HOOKS,
  RAISE_LEVEL_TASK,
  raiseTime,
  taskSlots,
  tasksOf,
  type DepartmentId,
  type DepartmentLevelHooks,
} from './index.js';

const d = tuning.departments;
const capAt = (cap: number): DepartmentLevelHooks => ({
  milestoneCap: () => cap,
  structure: () => [],
});
const raise = (department: DepartmentId) => ({ type: 'raise-department-level', department });
const levelOf = (state: GalaxyState, department: DepartmentId): number =>
  departmentsOf(state, 'a')?.[department].level ?? 0;

/** Raises a department one level and lets the task finish; returns the state after. */
function raised(
  world: ReturnType<typeof standInWorld>,
  state: GalaxyState,
  department: DepartmentId,
  now: number,
): { state: GalaxyState; at: number } {
  const started = must(world, state, raise(department), now);
  const task = tasksOf(started.state, 'a').running.find((t) => t.kind === RAISE_LEVEL_TASK);
  if (task === undefined) throw new Error('no raise running');
  return { state: advance(world, started.state, task.endsAt).state, at: task.endsAt };
}

describe('raising a department level (AR-0107)', () => {
  it('needs a milestone: the cap comes from the unlock registry (AR-0113)', () => {
    const world = standInWorld(STAND_IN_KINDS, NO_LEVEL_MILESTONES);
    const refused = send(world, departmentsGalaxy('no-milestones'), raise('science'), T0);
    expect(refused.ok || refused.rejection).toEqual({
      code: 'NOT_ALLOWED',
      message: 'Science needs a milestone to reach level 2.',
    });
    // The real rules, dev tools or not: the milestone cap.
    expect(gameRules({ dev: false }).levels).toBe(MILESTONE_LEVEL_HOOKS);
    expect(gameRules({ dev: true }).levels).toBe(MILESTONE_LEVEL_HOOKS);
    const real = standInWorld(STAND_IN_KINDS, MILESTONE_LEVEL_HOOKS);
    const fresh = departmentsGalaxy('milestone-cap');
    expect(send(real, fresh, raise('science'), T0).ok).toBe(false);
    // Settlement (milestone 4) allows level 2.
    const settled = {
      ...fresh,
      milestones: { a: { awarded: [1, 2, 3, 4].map((number) => ({ number, at: T0 })), closed: 0 } },
    };
    expect(send(real, settled, raise('science'), T0).ok).toBe(true);
  });

  it('is an Engineering task for the tuned time; the level rises when it completes', () => {
    const world = standInWorld(STAND_IN_KINDS, PLACEHOLDER_LEVEL_HOOKS);
    const started = must(world, neutralMorale(departmentsGalaxy('raise')), raise('science'), T0);
    const [task] = tasksOf(started.state, 'a').running;
    expect(task).toMatchObject({
      kind: RAISE_LEVEL_TASK,
      lead: 'engineering',
      support: null,
      params: { department: 'science', level: 2 },
    });
    expect(task?.endsAt).toBe(T0 + toRealMs(raiseTime(2)));
    expect(levelOf(started.state, 'science')).toBe(1); // not until it's built

    const done = advance(world, started.state, task?.endsAt ?? 0);
    expect(levelOf(done.state, 'science')).toBe(2);
    expect(done.events.map((e) => e.kind)).toEqual(['task-completed', 'department-level-raised']);
    expect(done.events[0]?.data).toMatchObject({
      readouts: { department: 'Science', raised: true, level: 2, slots: 1 },
    });
    // The placeholder milestone stops at level 2.
    const again = send(world, done.state, raise('science'), task?.endsAt ?? 0);
    expect(again.ok || again.rejection.message).toBe('Science needs a milestone to reach level 3.');
  });

  it('applies the new level at once: more slots start queued tasks, a faster level factor', () => {
    // A long watch, so it is still running when the raise to level 3 completes.
    const world = standInWorld(
      [...STAND_IN_KINDS, standInTask('watch', 'tactical', { days: 200 })],
      capAt(3),
    );
    let state = departmentsGalaxy('effects');
    let now = T0;
    ({ state, at: now } = raised(world, state, 'tactical', now));
    // Level 2: still one slot, but tasks are faster.
    state = must(world, state, { type: 'start-task', kind: 'watch' }, now).state;
    const patrol = tasksOf(state, 'a').running.find((t) => t.kind === 'watch');
    expect(patrol?.breakdown.level).toBe(d.levelFactors.value[1]);
    state = must(world, state, { type: 'start-task', kind: 'patrol' }, now).state;
    expect(tasksOf(state, 'a').queued.map((t) => t.kind)).toEqual(['patrol']);

    // Raising to level 3 opens a second slot; the queued patrol starts the moment it completes.
    const started = must(world, state, raise('tactical'), now);
    const raise3 = tasksOf(started.state, 'a').running.find((t) => t.kind === RAISE_LEVEL_TASK);
    if (raise3 === undefined) throw new Error('no raise');
    expect(raise3.endsAt).toBeLessThan(patrol?.endsAt ?? 0);
    const done = advance(world, started.state, raise3.endsAt);
    const tactical = departmentsOf(done.state, 'a')?.tactical;
    expect(tactical?.level).toBe(3);
    expect(tactical && taskSlots(tactical)).toBe(d.taskSlotsByLevel.value[2]);
    expect(tasksOf(done.state, 'a').queued).toEqual([]);
    expect(
      tasksOf(done.state, 'a')
        .running.filter((t) => t.lead === 'tactical')
        .map((t) => [t.kind, t.startedAt]),
    ).toEqual([
      ['watch', now],
      ['patrol', raise3.endsAt],
    ]);
  });

  it('never goes past level 5, or past the milestone cap', () => {
    const world = standInWorld(STAND_IN_KINDS, capAt(MAX_DEPARTMENT_LEVEL));
    let state = departmentsGalaxy('to-five');
    let now = T0;
    for (let level = 2; level <= MAX_DEPARTMENT_LEVEL; level++) {
      ({ state, at: now } = raised(world, state, 'medical', now));
      expect(levelOf(state, 'medical')).toBe(level);
    }
    const refused = send(world, state, raise('medical'), now);
    expect(refused.ok || refused.rejection.message).toBe('Medical is at the highest level.');

    // A cap above 5 changes nothing; a cap of 1 allows nothing.
    const wild = standInWorld(STAND_IN_KINDS, capAt(99));
    expect(send(wild, state, raise('medical'), now).ok).toBe(false);
  });

  it("takes the structure's materials when it starts, and gives them back if cancelled", () => {
    const hooks: DepartmentLevelHooks = {
      milestoneCap: () => 2,
      structure: (_state, _commanderId, department, level) =>
        department === 'science' ? [{ kind: 'supplies', id: 'alloy', amount: 5 * level }] : [],
    };
    const world = standInWorld(STAND_IN_KINDS, hooks);
    const state = departmentsGalaxy('structure');
    const short = send(world, state, raise('science'), T0);
    expect(short.ok || short.rejection.code).toBe('NOT_ALLOWED');
    expect(short.ok || short.rejection.message).toContain('alloy');

    const stocked = grantSupply(state, 'a', 'alloy', 12, T0);
    const started = must(world, stocked, raise('science'), T0);
    expect(suppliesOf(started.state, 'a')['alloy']).toBe(2);
    const [task] = tasksOf(started.state, 'a').running;
    const cancelled = must(world, started.state, { type: 'cancel-task', taskId: task?.id }, T0 + 1);
    expect(suppliesOf(cancelled.state, 'a')['alloy']).toBe(12);
    expect(levelOf(cancelled.state, 'science')).toBe(1);
  });

  it('refuses a second raise while one is under way, a skipped level, and a locked department', () => {
    const world = standInWorld(STAND_IN_KINDS, capAt(5));
    const started = must(world, departmentsGalaxy('refusals'), raise('science'), T0);
    const twice = send(world, started.state, raise('science'), T0);
    expect(twice.ok || twice.rejection.message).toBe('Science is already being raised.');
    const skipped = send(
      world,
      started.state,
      { type: 'start-task', kind: RAISE_LEVEL_TASK, params: { department: 'admin', level: 3 } },
      T0,
    );
    expect(skipped.ok || skipped.rejection.message).toBe(
      'Admin is at level 1: it can only rise to level 2.',
    );
    const locked = send(world, started.state, raise('farming'), T0);
    expect(locked.ok || locked.rejection.message).toBe("Farming isn't open yet.");
    // Another department's raise waits in Engineering's queue.
    const queued = must(world, started.state, raise('admin'), T0);
    expect(queued.events.map((e) => e.kind)).toContain('task-queued');
  });

  it('shows the cap, the next level and why it is blocked in the view', () => {
    const rules = gameRules({ dev: true });
    const fresh = departmentsGalaxy('view');
    // At Settlement (milestone 4), level 2 is allowed.
    const state = {
      ...fresh,
      milestones: { a: { awarded: [1, 2, 3, 4].map((number) => ({ number, at: T0 })), closed: 0 } },
    };
    const view = viewFor(state, 'a', T0, rules.views);
    if (!view.ok) throw new Error(view.error.message);
    const part = view.view.parts['departments'] as {
      departments: {
        id: string;
        levelCap: number;
        nextLevel: { level: number; baseDuration: number; blocked: string | null } | null;
        quality: number;
      }[];
    };
    const science = part.departments.find((x) => x.id === 'science');
    expect(science).toMatchObject({
      levelCap: 2,
      nextLevel: { level: 2, baseDuration: raiseTime(2), inputs: [], blocked: null },
    });
    const farming = part.departments.find((x) => x.id === 'farming');
    expect(farming?.nextLevel?.blocked).toBe("Farming isn't open yet.");
    const production = viewFor(fresh, 'a', T0, gameRules({ dev: false }).views);
    if (!production.ok) throw new Error(production.error.message);
    const prodScience = (production.view.parts['departments'] as typeof part).departments[1];
    expect(prodScience?.nextLevel?.blocked).toBe('Science needs a milestone to reach level 2.');
  });
});

describe('department quality and risk (AR-0107)', () => {
  it("rise with level and follow the head's trait; a Deputy is neutral", () => {
    const base = { unlocked: true, crew: 10, candidates: [] };
    const deputy = (level: number) => ({ ...base, level, head: null });
    const qualities = [1, 2, 3, 4, 5].map((level) => departmentQuality(deputy(level)));
    expect(qualities).toEqual(d.levelQuality.value);
    for (let i = 1; i < qualities.length; i++) {
      expect(qualities[i]).toBeGreaterThan(qualities[i - 1] as number);
    }
    const head = {
      id: 'head-1',
      trait: 'meticulous' as const,
      bornAt: T0,
      introducedAt: T0,
      appointedAt: T0,
    };
    const led = { ...base, level: 3, head };
    expect(departmentQuality(led)).toBeCloseTo(
      (d.levelQuality.value[2] as number) * headEffects('meticulous').quality,
      10,
    );
    expect(departmentRisk(deputy(1))).toBe(1);
    expect(departmentRisk({ ...led, head: { ...head, trait: 'daring' as const } })).toBe(
      headEffects('daring').risk,
    );
  });

  it('keeps every level number tagged Q118', () => {
    for (const entry of [d.levelRaiseTime, d.levelQuality, d.levelFactors, d.taskSlotsByLevel]) {
      expect(entry.source).toEqual({ question: 'Q118' });
    }
  });
});
