// The task framework (AR-0102; 0055 46a, 46g, 0067).

import { describe, expect, it } from 'vitest';
import { GalaxyStateSchema } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { compareCatchUp, type CatchUpScript, type ScriptedCommand } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  grantSupply,
  must,
  send,
  standInTask,
  standInWorld,
  suppliesOf,
  T0,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, toRealMs } from '../time/index.js';
import { viewFor } from '../views/index.js';
import { defineTaskSystem, slotsInUse, tasksOf, TASK_TIMER } from './index.js';

const world = standInWorld();
const TEN_DAYS = toRealMs(gameDays(10)); // about 39 real minutes

describe('starting a task (AR-0102)', () => {
  it('starts through a command, holds a slot and schedules its timer', () => {
    const state = neutralMorale(departmentsGalaxy());
    const sent = must(world, state, { type: 'start-task', kind: 'survey' }, T0 + 1);
    const [task] = tasksOf(sent.state, 'a').running;
    expect(task).toMatchObject({
      kind: 'survey',
      lead: 'science',
      support: null,
      params: {},
      inputs: [],
      startedAt: T0 + 1,
      endsAt: T0 + 1 + TEN_DAYS,
    });
    expect(task?.breakdown).toEqual({
      base: gameDays(10),
      crew: 1,
      head: 1,
      level: 1,
      morale: 1,
      duration: gameDays(10),
    });
    expect(sent.state.timers.find((t) => t.id === task?.timerId)?.kind).toBe(TASK_TIMER);
    expect(slotsInUse(tasksOf(sent.state, 'a'), 'science')).toBe(1);
    expect(sent.events.map((e) => [e.kind, e.data])).toEqual([
      [
        'task-started',
        {
          taskId: task?.id,
          kind: 'survey',
          name: 'Stand-in survey',
          lead: 'science',
          support: null,
          endsAt: task?.endsAt,
        },
      ],
    ]);
    expect(GalaxyStateSchema.safeParse(sent.state).success).toBe(true);
  });

  it('completes at its end time, frees the slot and reports its readouts', () => {
    const started = must(
      world,
      neutralMorale(departmentsGalaxy()),
      { type: 'start-task', kind: 'survey', params: { note: 'north' } },
      T0,
    );
    const [task] = tasksOf(started.state, 'a').running;
    const before = advance(world, started.state, T0 + TEN_DAYS - 1);
    expect(tasksOf(before.state, 'a').running).toHaveLength(1);
    expect(before.events).toEqual([]);

    const after = advance(world, before.state, T0 + TEN_DAYS + 5 * MS_PER_MINUTE);
    expect(tasksOf(after.state, 'a').running).toEqual([]);
    expect(after.events).toHaveLength(1);
    const [completed] = after.events;
    expect(completed).toMatchObject({
      kind: 'task-completed',
      at: T0 + TEN_DAYS,
      commanderId: 'a',
      data: {
        taskId: task?.id,
        kind: 'survey',
        lead: 'science',
        support: null,
        readouts: { roll: expect.any(Number), note: 'north' },
      },
    });
    // The slot is free again.
    expect(
      must(
        world,
        after.state,
        { type: 'start-task', kind: 'survey' },
        T0 + TEN_DAYS + 6 * MS_PER_MINUTE,
      ).state,
    ).toBeDefined();
  });

  it('runs departments in parallel, one task each at level 1', () => {
    let state = departmentsGalaxy();
    state = must(world, state, { type: 'start-task', kind: 'survey' }, T0).state;
    state = must(world, state, { type: 'start-task', kind: 'patrol' }, T0).state;
    expect(tasksOf(state, 'a').running.map((t) => t.lead)).toEqual(['science', 'tactical']);
    // A second Science task waits in the queue (AR-0103).
    const full = must(world, state, { type: 'start-task', kind: 'survey' }, T0 + 1);
    expect(full.events.map((e) => e.kind)).toEqual(['task-queued']);
    expect(tasksOf(full.state, 'a').running).toHaveLength(2);
  });

  it('holds a slot in both departments for a joint task', () => {
    let state = departmentsGalaxy();
    state = must(world, state, { type: 'start-task', kind: 'ground-survey' }, T0).state;
    const tasks = tasksOf(state, 'a');
    expect(tasks.running[0]).toMatchObject({ lead: 'science', support: 'tactical' });
    expect(slotsInUse(tasks, 'science')).toBe(1);
    expect(slotsInUse(tasks, 'tactical')).toBe(1);
    // Tactical's slot is taken by the joint task, so a patrol waits in the queue (AR-0103).
    const patrol = must(world, state, { type: 'start-task', kind: 'patrol' }, T0 + 1);
    expect(patrol.events.map((e) => e.kind)).toEqual(['task-queued']);
    // Both slots free when it completes.
    state = advance(world, state, T0 + TEN_DAYS).state;
    expect(slotsInUse(tasksOf(state, 'a'), 'tactical')).toBe(0);
    expect(
      must(world, state, { type: 'start-task', kind: 'patrol' }, T0 + TEN_DAYS).state,
    ).toBeDefined();
  });

  it('takes its inputs when it starts', () => {
    let state = grantSupply(departmentsGalaxy(), 'a', 'ore', 12, T0);
    state = must(world, state, { type: 'start-task', kind: 'refine' }, T0).state;
    expect(suppliesOf(state, 'a')).toEqual({ ore: 7 });
    expect(tasksOf(state, 'a').running[0]?.inputs).toEqual([
      { kind: 'supplies', id: 'ore', amount: 5 },
    ]);
  });

  it('rejects invalid starts without side effects', () => {
    const state = grantSupply(departmentsGalaxy(), 'a', 'ore', 3, T0);
    const cases: [unknown, string, string][] = [
      [{ type: 'start-task', kind: 'no-such-kind' }, 'NOT_FOUND', 'No task kind "no-such-kind".'],
      [{ type: 'start-task', kind: 'farm' }, 'NOT_ALLOWED', "Farming isn't open yet."],
      [
        { type: 'start-task', kind: 'survey', params: { note: 7 } },
        'VALIDATION',
        'Invalid parameters for Stand-in survey.',
      ],
      [{ type: 'start-task', kind: 'picky', params: { note: 'no' } }, 'NOT_ALLOWED', 'Not today.'],
      [
        { type: 'start-task', kind: 'refine' },
        'NOT_ALLOWED',
        'Not enough ore for Stand-in refine.',
      ],
      [{ type: 'start-task', kind: 'Bad Kind' }, 'VALIDATION', 'Invalid start-task command.'],
    ];
    const advanced = advance(world, state, T0 + 1).state;
    for (const [command, code, message] of cases) {
      const sent = send(world, state, command, T0 + 1);
      expect(sent.ok).toBe(false);
      if (sent.ok) continue;
      expect(sent.rejection.code).toBe(code);
      expect(sent.rejection.message).toBe(message);
      expect(sent.state).toEqual(advanced);
    }
  });

  it('gives each task its own seeded stream: the same task gives the same readouts', () => {
    const run = () => {
      const started = must(
        world,
        departmentsGalaxy('stream'),
        { type: 'start-task', kind: 'survey' },
        T0,
      );
      return advance(world, started.state, T0 + MS_PER_DAY).events[0]?.data;
    };
    expect(run()).toEqual(run());
  });

  it('refuses kinds that are repeated, badly named or supported by their own lead', () => {
    expect(() =>
      defineTaskSystem({ kinds: [standInTask('twice', 'science'), standInTask('twice', 'admin')] }),
    ).toThrow(/twice/);
    expect(() => defineTaskSystem({ kinds: [standInTask('Bad_Kind', 'science')] })).toThrow(
      /Bad task kind/,
    );
    expect(() =>
      defineTaskSystem({ kinds: [standInTask('self', 'science', { support: 'science' })] }),
    ).toThrow(/own lead/);
  });
});

describe('tasks across time (AR-0102)', () => {
  it('give the same result however time is sliced', () => {
    const script: ScriptedCommand[] = [];
    for (let day = 0; day < 3; day++) {
      for (const kind of ['survey', 'patrol', 'ground-survey']) {
        script.push({
          at: T0 + day * MS_PER_DAY + 1,
          commanderId: 'a',
          command: { type: 'start-task', kind },
        });
      }
    }
    script.sort((x, y) => x.at - y.at);
    const catchUp: CatchUpScript = {
      name: 'stand-in tasks',
      start: departmentsGalaxy('slices'),
      commands: world.commands,
      timerKinds: world.timerKinds,
      script,
      target: T0 + 4 * MS_PER_DAY,
    };
    const { runs, differences } = compareCatchUp(catchUp, [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_MINUTE },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'tasks', minMs: 1, maxMs: 3 * MS_PER_HOUR },
    ]);
    expect(differences).toEqual([]);
    expect(runs[0]?.events.filter((e) => e.kind === 'task-completed').length).toBeGreaterThan(0);
  });
});

describe('the dev task kinds and the view (AR-0102)', () => {
  it('registers start-task everywhere and the drills only with dev tools on', () => {
    expect(Object.keys(gameRules({ dev: false }).commands.definitions)).toEqual([
      'start-task',
      'cancel-task',
      'remove-queued-task',
      'reorder-queue',
      'transfer-crew',
      'choose-head',
      'raise-department-level',
      'close-milestone-event',
      'suppress-underground',
      'purge-underground',
      'grant-concessions',
      'grant-amnesty',
      'send-relief',
      'abdicate',
      'name-body',
      'vent-nutrillium',
      'set-vent-order',
      'save-process',
      'set-rationing',
      'wake-passengers',
      'return-to-cryo',
      'set-wake-order',
      'retire-command',
    ]);
    expect(Object.keys(gameRules({ dev: false }).tasks.kinds)).toEqual([
      'raise-department-level',
      'system-sweep',
      'orbital-scan',
      'detailed-survey',
      'ground-survey',
      'place-scan',
      'core-sample',
      'line-containment',
      'plot-course',
      'upgrade-jump-drive',
      'jump',
      'refine-residual-ore',
      'mine-deposit',
      'test-batch',
      'analyze-results',
      'run-process',
      'refine-material',
      'build-component',
      'hunt',
      'treat-injuries',
      'treat-outbreak',
      'research-treatment',
      'build-resistance',
      'make-medical-supplies',
      'lab-test',
      'treatment-trial',
      'survey-species',
    ]);
    const dev = gameRules({ dev: true });
    expect(Object.keys(dev.tasks.kinds)).toContain('dev-drill-engineering');
    expect(Object.keys(dev.tasks.kinds)).toContain('dev-joint-sweep');
  });

  it('shows slots, running tasks with their breakdown and the kinds each department can start', () => {
    const rules = gameRules({ dev: true });
    const devWorld = {
      system: rules.tasks,
      commands: rules.commands,
      timerKinds: rules.timerKinds,
    };
    const state = must(
      devWorld,
      departmentsGalaxy('view'),
      { type: 'start-task', kind: 'dev-joint-sweep' },
      T0,
    ).state;
    const result = viewFor(state, 'a', T0 + 1, rules.views);
    if (!result.ok) throw new Error(result.error.message);
    const { departments } = result.view.parts['departments'] as {
      departments: {
        id: string;
        slots: number;
        running: { role: string; partner: string | null; name: string; breakdown: unknown }[];
        taskKinds: { id: string; support: string | null }[];
      }[];
    };
    const science = departments.find((d) => d.id === 'science');
    const tactical = departments.find((d) => d.id === 'tactical');
    expect(science?.slots).toBe(1);
    expect(science?.running).toEqual([
      expect.objectContaining({ role: 'lead', partner: 'tactical', name: 'Joint sweep (dev)' }),
    ]);
    expect(tactical?.running).toEqual([
      expect.objectContaining({ role: 'support', partner: 'science' }),
    ]);
    expect(science?.taskKinds).toEqual([
      { id: 'detailed-survey', name: 'Detailed Survey', support: 'telemetry' },
      { id: 'ground-survey', name: 'Ground Survey', support: 'tactical' },
      { id: 'core-sample', name: 'Core Sample', support: null },
      { id: 'analyze-results', name: 'Analyze Results', support: null },
      { id: 'lab-test', name: 'Lab Test', support: null },
      { id: 'survey-species', name: 'Species Survey', support: null },
      { id: 'dev-drill-science', name: 'Drill (dev)', support: null },
      { id: 'dev-joint-sweep', name: 'Joint sweep (dev)', support: 'tactical' },
    ]);
  });
});
