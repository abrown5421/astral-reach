// Queues and cancelling (AR-0103; 0055 46b, 0097 D2).

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { compareCatchUp, type ScriptedCommand } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  grantSupply,
  must,
  send,
  STAND_IN_KINDS,
  standInTask,
  standInWorld,
  suppliesOf,
  T0,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { queueOf, tasksOf } from './index.js';

const world = standInWorld([...STAND_IN_KINDS, standInTask('assay', 'mining-and-refining')]);
const TEN_DAYS = toRealMs(gameDays(10));

const start = (kind: string, params?: unknown) => ({
  type: 'start-task',
  kind,
  ...(params === undefined ? {} : { params }),
});

function queueIds(state: GalaxyState, department: Parameters<typeof queueOf>[1]): string[] {
  return queueOf(tasksOf(state, 'a'), department).map((t) => t.id);
}

/** One Science survey running and `queued` more waiting. */
function busyScience(queued: number): GalaxyState {
  let state = neutralMorale(departmentsGalaxy('queues'));
  for (let i = 0; i <= queued; i++) {
    state = must(world, state, start('survey', { note: `s${i}` }), T0).state;
  }
  return state;
}

describe('queues (AR-0103)', () => {
  it('queue about 3 tasks per department (Q118) and refuse more', () => {
    expect(tuning.departments.queueLength.value).toBe(3);
    const state = busyScience(3);
    expect(tasksOf(state, 'a').running).toHaveLength(1);
    expect(queueIds(state, 'science')).toHaveLength(3);
    const fifth = send(world, state, start('survey'), T0);
    expect(fifth.ok ? 'ok' : fifth.rejection).toEqual({
      code: 'CONFLICT',
      message: "Science's queue is full.",
    });
  });

  it('report each task queued with its place, taking nothing yet', () => {
    let state = grantSupply(departmentsGalaxy('queued'), 'a', 'ore', 6, T0);
    state = must(world, state, start('refine'), T0).state;
    const queued = must(world, state, start('refine'), T0);
    expect(queued.events.map((e) => [e.kind, (e.data as { position: number }).position])).toEqual([
      ['task-queued', 1],
    ]);
    expect(suppliesOf(queued.state, 'a')).toEqual({ ore: 1 });
  });

  it('start queued tasks on their own, in order, as the slot frees', () => {
    const state = busyScience(3);
    const [first, ...waiting] = [
      ...tasksOf(state, 'a').running.map((t) => t.id),
      ...queueIds(state, 'science'),
    ];
    const after = advance(world, state, T0 + TEN_DAYS);
    expect(after.events.map((e) => [e.kind, (e.data as { taskId: string }).taskId])).toEqual([
      ['task-completed', first],
      ['task-started', waiting[0]],
    ]);
    const running = tasksOf(after.state, 'a').running[0];
    expect(running?.startedAt).toBe(T0 + TEN_DAYS);
    expect(running?.params).toEqual({ note: 's1' });
    // Everything done after four tasks' time, one after another.
    const done = advance(world, after.state, T0 + 4 * TEN_DAYS);
    expect(tasksOf(done.state, 'a')).toEqual({ running: [], queued: [] });
    expect(done.events.filter((e) => e.kind === 'task-completed')).toHaveLength(3);
  });

  it('keep their order: a new task waits behind queued ones even if its own slot is free', () => {
    let state = departmentsGalaxy('order');
    state = must(world, state, start('patrol'), T0).state; // Tactical busy
    state = must(world, state, start('ground-survey'), T0).state; // needs Tactical: queued in Science
    const survey = must(world, state, start('survey'), T0 + 1);
    expect(survey.events.map((e) => e.kind)).toEqual(['task-queued']);
    expect(tasksOf(survey.state, 'a').queued.map((t) => t.kind)).toEqual([
      'ground-survey',
      'survey',
    ]);
    // When the patrol ends, the joint task takes both slots and the survey keeps waiting.
    const after = advance(world, survey.state, T0 + TEN_DAYS);
    expect(tasksOf(after.state, 'a').running.map((t) => t.kind)).toEqual(['ground-survey']);
    expect(tasksOf(after.state, 'a').queued.map((t) => t.kind)).toEqual(['survey']);
  });

  it('skip a task whose inputs are missing when its turn comes, with a readout, and start the next', () => {
    let state = grantSupply(departmentsGalaxy('skip'), 'a', 'ore', 7, T0);
    state = must(world, state, start('refine'), T0).state; // takes 5, leaves 2
    state = must(world, state, start('refine'), T0).state; // queued: needs 5 when it starts
    state = must(world, state, start('assay'), T0).state; // queued behind it
    const queuedRefine = tasksOf(state, 'a').queued[0];
    const after = advance(world, state, T0 + TEN_DAYS);
    expect(after.events.map((e) => e.kind)).toEqual([
      'task-completed',
      'task-skipped',
      'task-started',
    ]);
    expect(after.events[1]?.data).toEqual({
      taskId: queuedRefine?.id,
      kind: 'refine',
      lead: 'mining-and-refining',
      support: null,
      reason: 'Not enough ore for Stand-in refine.',
      name: 'Stand-in refine',
    });
    expect(tasksOf(after.state, 'a').running.map((t) => t.kind)).toEqual(['assay']);
    expect(suppliesOf(after.state, 'a')).toEqual({ ore: 2 });
  });
});

describe('reordering and removing queued tasks (AR-0103)', () => {
  it('reorder a department’s queue for free', () => {
    const state = busyScience(3);
    const [x, y, z] = queueIds(state, 'science');
    const reordered = must(
      world,
      state,
      { type: 'reorder-queue', department: 'science', taskIds: [z, x, y] },
      T0 + 1,
    );
    expect(queueIds(reordered.state, 'science')).toEqual([z, x, y]);
    expect(reordered.events.map((e) => e.kind)).toEqual(['queue-reordered']);
    // The reordered first task is the next to start.
    const after = advance(world, reordered.state, T0 + TEN_DAYS);
    expect(tasksOf(after.state, 'a').running[0]?.id).toBe(z);
  });

  it('refuse an order that is not the whole queue, each task once', () => {
    const state = busyScience(3);
    const [x, y, z] = queueIds(state, 'science');
    for (const taskIds of [
      [x, y],
      [x, y, y],
      [x, y, 'task-999'],
      [x, y, z, z],
    ]) {
      const sent = send(
        world,
        state,
        { type: 'reorder-queue', department: 'science', taskIds },
        T0,
      );
      expect(sent.ok ? 'ok' : sent.rejection.code).toBe('CONFLICT');
    }
  });

  it('remove a queued task for free', () => {
    const state = busyScience(2);
    const [x, y] = queueIds(state, 'science');
    const removed = must(world, state, { type: 'remove-queued-task', taskId: x }, T0 + 1);
    expect(queueIds(removed.state, 'science')).toEqual([y]);
    expect(removed.events.map((e) => e.kind)).toEqual(['task-removed']);
    const again = send(world, removed.state, { type: 'remove-queued-task', taskId: x }, T0 + 1);
    expect(again.ok ? 'ok' : again.rejection.code).toBe('NOT_FOUND');
  });
});

describe('cancelling a running task (AR-0103; 0097 D2)', () => {
  it('loses its time, refunds its inputs in full and starts the next queued task', () => {
    let state = grantSupply(departmentsGalaxy('cancel'), 'a', 'ore', 10, T0);
    state = must(world, state, start('refine'), T0).state;
    state = must(world, state, start('assay'), T0).state;
    expect(suppliesOf(state, 'a')).toEqual({ ore: 5 });
    const running = tasksOf(state, 'a').running[0];
    const halfway = T0 + Math.round(TEN_DAYS / 2);
    const cancelled = must(world, state, { type: 'cancel-task', taskId: running?.id }, halfway);
    expect(suppliesOf(cancelled.state, 'a')).toEqual({ ore: 10 });
    expect(cancelled.state.timers.some((t) => t.id === running?.timerId)).toBe(false);
    expect(cancelled.events.map((e) => e.kind)).toEqual(['task-cancelled', 'task-started']);
    expect(cancelled.events[0]?.data).toMatchObject({
      taskId: running?.id,
      refunded: [{ kind: 'supplies', id: 'ore', amount: 5 }],
    });
    const next = tasksOf(cancelled.state, 'a').running[0];
    expect(next?.kind).toBe('assay');
    expect(next?.startedAt).toBe(halfway);
    // The cancelled task never completes.
    const later = advance(world, cancelled.state, T0 + 3 * TEN_DAYS);
    expect(
      later.events.filter((e) => (e.data as { taskId: string }).taskId === running?.id),
    ).toEqual([]);
  });

  it('frees both slots of a joint task', () => {
    let state = departmentsGalaxy('cancel-joint');
    state = must(world, state, start('ground-survey'), T0).state;
    state = must(world, state, start('patrol'), T0).state; // waits for Tactical
    const joint = tasksOf(state, 'a').running[0];
    const cancelled = must(world, state, { type: 'cancel-task', taskId: joint?.id }, T0 + 1);
    expect(tasksOf(cancelled.state, 'a').running.map((t) => t.kind)).toEqual(['patrol']);
  });

  it('refuses a task that is not running (queued ones are removed instead)', () => {
    const state = busyScience(1);
    const [queued] = queueIds(state, 'science');
    for (const taskId of [queued, 'task-999']) {
      const sent = send(world, state, { type: 'cancel-task', taskId }, T0);
      expect(sent.ok ? 'ok' : sent.rejection.code).toBe('NOT_FOUND');
    }
  });
});

describe('queues across a long offline gap (AR-0103)', () => {
  it('chain the same way in one advance as in many small ones', () => {
    const departments = [
      'survey',
      'patrol',
      'assay',
      'picky',
      'ground-survey',
      'survey',
      'patrol',
    ] as const;
    const script: ScriptedCommand[] = departments.flatMap((kind, i) => [
      { at: T0 + i, commanderId: 'a', command: start(kind) },
      { at: T0 + i, commanderId: 'a', command: start(kind) },
    ]);
    const { runs, differences } = compareCatchUp(
      {
        name: 'full queues, three days away',
        start: departmentsGalaxy('offline'),
        commands: world.commands,
        timerKinds: world.timerKinds,
        script,
        target: T0 + 3 * MS_PER_DAY,
      },
      [
        { kind: 'single' },
        { kind: 'every', ms: MS_PER_MINUTE },
        { kind: 'every', ms: MS_PER_HOUR },
        { kind: 'random', seed: 'offline-queues', minMs: 1, maxMs: 6 * MS_PER_HOUR },
      ],
    );
    expect(differences).toEqual([]);
    const [single] = runs;
    expect(single?.rejections.map((r) => r.rejection.code)).toEqual(['CONFLICT', 'CONFLICT']);
    expect(tasksOf(single?.state as GalaxyState, 'a')).toEqual({ running: [], queued: [] });
  });
});
