// Departments while the Commander is away (AR-0109; 0055, 0097, 0062, CLAUDE.md testing rules):
// full queues in every department through days offline, the same in one advance or many; a
// department with no crew (and no head) still finishing its tasks at the slowest speed; a head
// leaving offline, a Deputy taking over and the choice waiting for the Commander; and cancel
// refunding inputs in full.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { compareCatchUp, type ScriptedCommand } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  grantSupply,
  must,
  standInTask,
  standInWorld,
  suppliesOf,
  T0,
  withCrew,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { timerEndsAt } from '../timers/schema.js';
import { tuning } from '../tuning/index.js';
import {
  departmentsOf,
  HEAD_CANDIDATE_COUNT,
  HEAD_DEPARTURE_TIMER,
  STARTING_DEPARTMENT_IDS,
  tasksOf,
  type CommanderDepartments,
  type DepartmentId,
} from './index.js';

/** A drill per starting department, of different lengths so completions interleave. */
const DRILLS = STARTING_DEPARTMENT_IDS.map((id, i) =>
  standInTask(`drill-${id}`, id, { days: 3 + i }),
);
const world = standInWorld([
  ...DRILLS,
  standInTask('refine', 'mining-and-refining', { days: 10, takes: { ore: 2.5 } }),
]);
const QUEUE = tuning.departments.queueLength.value;

function defined<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}
const own = (state: GalaxyState, id = 'a'): CommanderDepartments =>
  defined(departmentsOf(state, id), `${id}'s departments`);
const drill = (department: DepartmentId) => ({ type: 'start-task', kind: `drill-${department}` });

describe('departments offline (AR-0109)', () => {
  it('run full queues in every department through 3 days away, the same in one advance or many', () => {
    // Seeded crew and heads: real speeds, and heads may leave while the Commander is away.
    const start = departmentsGalaxy('busy-offline', ['a'], { seededCrew: true, seededHeads: true });
    const script: ScriptedCommand[] = STARTING_DEPARTMENT_IDS.flatMap((department) =>
      Array.from({ length: 1 + QUEUE }, () => ({
        at: T0,
        commanderId: 'a',
        command: drill(department),
      })),
    );
    const { runs, differences } = compareCatchUp(
      {
        name: 'full queues for 3 days',
        start,
        commands: world.commands,
        timerKinds: world.timerKinds,
        script,
        target: T0 + 3 * MS_PER_DAY,
      },
      [
        { kind: 'single' },
        { kind: 'every', ms: MS_PER_HOUR },
        { kind: 'random', seed: 'busy-offline', minMs: 60_000, maxMs: 3 * MS_PER_HOUR },
      ],
    );
    expect(differences).toEqual([]);
    const run = defined(runs[0]);
    expect(run.rejections).toEqual([]);
    // Every department filled its slot and its queue, and worked through all of it.
    const queued = run.events.filter((e) => e.kind === 'task-queued');
    expect(queued).toHaveLength(STARTING_DEPARTMENT_IDS.length * QUEUE);
    const done = run.events.filter((e) => e.kind === 'task-completed');
    expect(done).toHaveLength(STARTING_DEPARTMENT_IDS.length * (1 + QUEUE));
    expect(tasksOf(run.state, 'a')).toEqual({ running: [], queued: [] });
    // Each queue ran in order, one task after another in its single slot.
    for (const department of STARTING_DEPARTMENT_IDS) {
      const ends = done
        .filter((e) => (e.data as { lead: string }).lead === department)
        .map((e) => e.at);
      expect(ends).toHaveLength(1 + QUEUE);
      expect([...ends].sort((a, b) => a - b)).toEqual(ends);
    }
  });

  it('finish tasks in a department with no crew and no head, at the slowest speed (0062 92a)', () => {
    let state = withCrew(neutralMorale(departmentsGalaxy('no-crew')), 'a', 'science', 0);
    const science = own(state).science;
    state = {
      ...state,
      departments: {
        ...state.departments,
        a: { ...own(state), science: { ...science, head: null } },
      },
    };
    const started = must(world, state, drill('science'), T0);
    const queuedToo = must(world, started.state, drill('science'), T0).state;
    expect(tasksOf(queuedToo, 'a').queued).toHaveLength(1); // no crew: one slot
    const running = defined(tasksOf(queuedToo, 'a').running[0], 'running task');
    const slowest = tuning.departments.crewFactorBounds.value[1];
    expect(running.breakdown).toMatchObject({ crew: slowest, head: 1 });
    const each = toRealMs(gameDays(4 * slowest)); // Science's drill is 4 game days
    expect(running.endsAt).toBe(T0 + each);
    // A week away in one advance: both finish, one after the other, in the one slot.
    const after = advance(world, queuedToo, T0 + 7 * MS_PER_DAY);
    const done = after.events.filter((e) => e.kind === 'task-completed');
    expect(done.map((e) => e.at)).toEqual([T0 + each, T0 + 2 * each]);
    expect(tasksOf(after.state, 'a')).toEqual({ running: [], queued: [] });
  });

  it('install a Deputy when a head leaves offline, keep working, and wait for the Commander to choose', () => {
    const state = departmentsGalaxy('head-offline', ['a'], { seededHeads: true });
    const first = defined(
      state.timers
        .filter((t) => t.kind === HEAD_DEPARTURE_TIMER && t.owner === 'a')
        .sort((x, y) => timerEndsAt(x) - timerEndsAt(y))[0],
      'departure',
    );
    const department = (first.payload as { department: DepartmentId }).department;
    const leaves = timerEndsAt(first);
    const head = defined(own(state)[department].head, 'head');

    // A long task started just before, then away for two weeks in one advance.
    const long = standInWorld([standInTask('watch', department, { days: 60 })]);
    const before = Math.max(T0, leaves - MS_PER_HOUR);
    const started = must(long, state, { type: 'start-task', kind: 'watch' }, before);
    const task = defined(tasksOf(started.state, 'a').running[0], 'task');
    const away = advance(long, started.state, leaves + 14 * MS_PER_DAY);

    const lost = away.events.filter(
      (e) =>
        (e.kind === 'head-died' || e.kind === 'head-retired') &&
        (e.data as { department: string }).department === department,
    );
    expect(lost).toHaveLength(1);
    expect(lost[0]?.at).toBe(leaves);
    expect(lost[0]?.data).toMatchObject({ headId: head.id });
    const now = own(away.state)[department];
    expect(now.head).toBeNull();
    expect(now.candidates).toHaveLength(HEAD_CANDIDATE_COUNT);
    // The running task kept the duration it started with and finished on time.
    const finished = away.events.find(
      (e) => e.kind === 'task-completed' && (e.data as { taskId: string }).taskId === task.id,
    );
    expect(finished?.at).toBe(task.endsAt);
    // No one is appointed for the Commander, however long they stay away.
    expect(away.events.some((e) => e.kind === 'head-appointed')).toBe(false);
    const later = advance(long, away.state, leaves + 60 * MS_PER_DAY);
    expect(own(later.state)[department].head).toBeNull();
    expect(own(later.state)[department].candidates).toEqual(now.candidates);
    // A task started under the Deputy runs at neutral head speed.
    const deputy = must(
      long,
      later.state,
      { type: 'start-task', kind: 'watch' },
      leaves + 60 * MS_PER_DAY,
    );
    expect(tasksOf(deputy.state, 'a').running[0]?.breakdown.head).toBe(1);
    // The choice is still there when they come back.
    const candidate = defined(now.candidates[0], 'candidate');
    const chosen = must(
      long,
      deputy.state,
      { type: 'choose-head', department, candidateId: candidate.id },
      leaves + 60 * MS_PER_DAY,
    );
    expect(own(chosen.state)[department].head?.id).toBe(candidate.id);
  });

  it('refund a cancelled task’s inputs in full, even after time away', () => {
    let state = grantSupply(departmentsGalaxy('refunds'), 'a', 'ore', 10, T0);
    state = must(world, state, { type: 'start-task', kind: 'refine' }, T0).state;
    state = must(world, state, { type: 'start-task', kind: 'refine' }, T0).state;
    // The running one took its ore; the queued one takes nothing until it starts.
    expect(suppliesOf(state, 'a')['ore']).toBe(7.5);
    const [running] = tasksOf(state, 'a').running;
    // Away for most of the task's time, then cancelled: all of its ore comes back.
    const late = T0 + toRealMs(gameDays(9));
    const cancelled = must(
      world,
      state,
      { type: 'cancel-task', taskId: defined(running, 'running').id },
      late,
    );
    expect(cancelled.events[0]?.data).toMatchObject({
      refunded: [{ kind: 'supplies', id: 'ore', amount: 2.5 }],
    });
    // The queued one started at once and took its own ore.
    expect(suppliesOf(cancelled.state, 'a')['ore']).toBe(7.5);
    const next = defined(tasksOf(cancelled.state, 'a').running[0], 'next');
    const again = must(world, cancelled.state, { type: 'cancel-task', taskId: next.id }, late);
    expect(suppliesOf(again.state, 'a')['ore']).toBe(10);
    // Nothing else moves the ore while away.
    const away = advance(world, again.state, late + 3 * MS_PER_DAY);
    expect(suppliesOf(away.state, 'a')['ore']).toBe(10);
    expect(tasksOf(away.state, 'a')).toEqual({ running: [], queued: [] });
  });
});
