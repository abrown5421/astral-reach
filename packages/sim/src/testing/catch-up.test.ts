import { placedCommander } from '../galaxy/index.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { changeKind, defineChangeKinds, entityPath, recordChange } from '../changes/index.js';
import { defineCommand, defineCommandRegistry, reject } from '../commands/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { createRng } from '../rng/index.js';
import { rootSeed } from '../seed/index.js';
import {
  GAME_DAYS_PER_YEAR,
  gameDays,
  gameMonths,
  gameYears,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from '../time/index.js';
import {
  advanceTo,
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import {
  catchUpDifference,
  compareCatchUp,
  runCatchUp,
  type CatchUpScript,
  type ScriptedCommand,
  type Stepping,
} from './catch-up.js';

// ---- A stand-in scenario: mining, surveys, multi-leg expeditions and mass launches. ----

const changeKinds = defineChangeKinds({
  mined: changeKind(z.object({ amount: z.number().int().min(1) }), (entity, { amount }) => {
    const body = entity as { ore: number };
    return { ore: Math.max(0, body.ore - amount) };
  }),
});

function must<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result as Extract<T, { ok: true }>;
}

const timerKinds: TimerKinds = defineTimerKinds({
  // Every 3 game months (6 real hours): mine a seeded amount from a body, then schedule the next cycle.
  'mine-cycle': timerKind(z.object({ body: z.string() }), (state, timer, { now, rng }) => {
    const amount = rng.nextInt(1, 10);
    const changed = must(
      recordChange(
        state,
        { entity: timer.payload.body, kind: 'mined', data: { amount } },
        now,
        changeKinds,
      ),
    );
    const next = must(
      scheduleTimer(
        changed.value.state,
        { kind: 'mine-cycle', duration: gameMonths(3), payload: timer.payload, owner: timer.owner },
        now,
        timerKinds,
      ),
    );
    return {
      state: next.state,
      events: [{ kind: 'ore-mined', data: { body: timer.payload.body, amount } }],
    };
  }),
  survey: timerKind(z.object({ body: z.string() }), (state, timer, { rng }) => ({
    state,
    events: [
      {
        kind: 'survey-complete',
        data: { body: timer.payload.body, richness: rng.nextInt(1, 100) },
      },
    ],
  })),
  // A chain: each leg takes 2 game days (about 8 real minutes) and starts the next.
  'expedition-leg': timerKind(
    z.object({ legsLeft: z.number().int().min(0) }),
    (state, timer, { now }) => {
      const events = [{ kind: 'leg-complete', data: { legsLeft: timer.payload.legsLeft } }];
      if (timer.payload.legsLeft === 0) return { state, events };
      const next = must(
        scheduleTimer(
          state,
          {
            kind: 'expedition-leg',
            duration: gameDays(2),
            payload: { legsLeft: timer.payload.legsLeft - 1 },
            owner: timer.owner,
          },
          now,
          timerKinds,
        ),
      );
      return { state: next.state, events };
    },
  ),
  // Recurring with a fixed count, for the performance check.
  pulse: timerKind(
    z.object({ every: z.number().positive(), left: z.number().int().min(0) }),
    (state, timer, { now }) => {
      if (timer.payload.left === 0) return { state, events: [] };
      const next = must(
        scheduleTimer(
          state,
          {
            kind: 'pulse',
            duration: gameDays(timer.payload.every),
            payload: { ...timer.payload, left: timer.payload.left - 1 },
            owner: timer.owner,
          },
          now,
          timerKinds,
        ),
      );
      return { state: next.state, events: [] };
    },
  ),
});

const BodyId = z.string().regex(/^body:b-\d+$/);
const commands = defineCommandRegistry([
  defineCommand('join-galaxy', {}, (state, _c, { now, commanderId }) =>
    Object.hasOwn(state.commanders, commanderId)
      ? reject('CONFLICT', 'Already joined.')
      : {
          state: {
            ...state,
            commanders: { ...state.commanders, [commanderId]: placedCommander(commanderId, now) },
          },
          events: [],
        },
  ),
  defineCommand('start-mining', { body: BodyId }, (state, { body }, { now, commanderId }) => {
    const next = scheduleTimer(
      state,
      { kind: 'mine-cycle', duration: gameMonths(3), payload: { body }, owner: commanderId },
      now,
      timerKinds,
    );
    return next.ok
      ? { state: next.state, events: [{ kind: 'mining-started', data: { body } }] }
      : reject('VALIDATION', next.error.message);
  }),
  defineCommand('start-survey', { body: BodyId }, (state, { body }, { now, commanderId }) => {
    const next = scheduleTimer(
      state,
      { kind: 'survey', duration: gameMonths(3), payload: { body }, owner: commanderId },
      now,
      timerKinds,
    );
    return next.ok ? { state: next.state, events: [] } : reject('VALIDATION', next.error.message);
  }),
  defineCommand(
    'start-expedition',
    { legs: z.number().int().min(1).max(500) },
    (state, { legs }, { now, commanderId }) => {
      const next = scheduleTimer(
        state,
        {
          kind: 'expedition-leg',
          duration: gameDays(2),
          payload: { legsLeft: legs - 1 },
          owner: commanderId,
        },
        now,
        timerKinds,
      );
      return next.ok ? { state: next.state, events: [] } : reject('VALIDATION', next.error.message);
    },
  ),
  defineCommand(
    'mass-launch',
    { count: z.number().int().min(1).max(1000) },
    (state, { count }, { now, commanderId }) => {
      let current = state;
      for (let i = 0; i < count; i++) {
        const next = scheduleTimer(
          current,
          {
            kind: 'survey',
            duration: gameMonths(1),
            payload: { body: `body:b-${i}` },
            owner: commanderId,
          },
          now,
          timerKinds,
        );
        if (!next.ok) return reject('VALIDATION', next.error.message);
        current = next.state;
      }
      return { state: current, events: [] };
    },
  ),
  defineCommand('cancel-timer', { kind: z.string() }, (state, { kind }, { commanderId }) => {
    const target = state.timers.find((t) => t.kind === kind && t.owner === commanderId);
    if (!target) return reject('NOT_FOUND', 'No such timer.');
    const result = cancelTimer(state, target.id);
    return {
      state: result.state,
      events: [{ kind: 'timer-cancelled', data: { timerId: target.id } }],
    };
  }),
]);

const T0 = 1_767_225_600_000;
const start = (): GalaxyState => createGalaxyState(rootSeed('catch-up'), 1, T0);
const body = (n: number) => entityPath(['body', `b-${n}`]);

/** The stand-in scenario over a gap: three Commanders, mining, expeditions, surveys, a mass launch and a cancel. */
function standInScenario(gap: number): CatchUpScript {
  const third = T0 + Math.floor(gap / 3);
  const half = T0 + Math.floor(gap / 2);
  const script: ScriptedCommand[] = [
    { at: T0, commanderId: 'cmdr-a', command: { type: 'join-galaxy' } },
    { at: T0, commanderId: 'cmdr-b', command: { type: 'join-galaxy' } },
    { at: T0, commanderId: 'cmdr-a', command: { type: 'start-mining', body: body(1) } },
    { at: T0, commanderId: 'cmdr-b', command: { type: 'start-mining', body: body(2) } },
    { at: T0, commanderId: 'cmdr-a', command: { type: 'start-expedition', legs: 40 } },
    { at: T0, commanderId: 'cmdr-b', command: { type: 'mass-launch', count: 200 } },
    { at: third, commanderId: 'cmdr-c', command: { type: 'join-galaxy' } },
    { at: third, commanderId: 'cmdr-c', command: { type: 'start-mining', body: body(1) } },
    { at: third, commanderId: 'cmdr-a', command: { type: 'cancel-timer', kind: 'mine-cycle' } },
    { at: third, commanderId: 'cmdr-c', command: { type: 'join-galaxy' } },
    { at: half, commanderId: 'cmdr-b', command: { type: 'start-survey', body: body(3) } },
    { at: half, commanderId: 'cmdr-a', command: { type: 'start-expedition', legs: 25 } },
  ];
  return {
    name: `stand-in over ${gap / MS_PER_HOUR} h`,
    start: start(),
    commands,
    timerKinds,
    script,
    target: T0 + gap,
  };
}

const WEEK = 7 * MS_PER_DAY;
const gaps: { name: string; gap: number; steppings: Stepping[] }[] = [
  {
    name: '6 hours',
    gap: 6 * MS_PER_HOUR,
    steppings: [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_MINUTE },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'six-hours', minMs: MS_PER_MINUTE, maxMs: 30 * MS_PER_MINUTE },
    ],
  },
  {
    name: '3 days',
    gap: 3 * MS_PER_DAY,
    steppings: [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_MINUTE },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'three-days', minMs: MS_PER_MINUTE, maxMs: 3 * MS_PER_HOUR },
    ],
  },
  {
    name: '2 weeks',
    gap: 2 * WEEK,
    steppings: [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'two-weeks', minMs: 10 * MS_PER_MINUTE, maxMs: 12 * MS_PER_HOUR },
    ],
  },
  {
    name: '8 weeks',
    gap: 8 * WEEK,
    steppings: [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'eight-weeks', minMs: 30 * MS_PER_MINUTE, maxMs: MS_PER_DAY },
    ],
  },
];

describe('step-size equivalence (stand-in scenario)', () => {
  for (const { name, gap, steppings } of gaps) {
    it(`gives the same state and events over ${name} however time is sliced`, () => {
      const { runs, differences } = compareCatchUp(standInScenario(gap), steppings);
      expect(differences).toEqual([]);
      const [single] = runs;
      expect(single?.events.length).toBeGreaterThan(200);
      expect(single?.rejections.map((r) => r.rejection.code)).toEqual(['CONFLICT']);
    }, 60_000);
  }

  it('actually exercises chains, mining changes and simultaneous timers', () => {
    const run = runCatchUp(standInScenario(8 * WEEK), { kind: 'single' });
    const kinds = new Map<string, number>();
    for (const e of run.events) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
    expect(kinds.get('leg-complete')).toBe(65);
    expect(kinds.get('survey-complete')).toBe(201);
    expect(kinds.get('timer-cancelled')).toBe(1);
    expect(kinds.get('ore-mined')).toBeGreaterThan(400);
    expect(Object.keys(run.state.changes).length).toBe(2);
  });
});

describe('the harness', () => {
  it('reports differences between runs', () => {
    const script = standInScenario(6 * MS_PER_HOUR);
    const base = runCatchUp(script, { kind: 'single' });
    expect(
      catchUpDifference(base, runCatchUp(script, { kind: 'every', ms: MS_PER_HOUR })),
    ).toBeNull();
    const later = runCatchUp(
      { ...script, target: script.target + MS_PER_HOUR },
      { kind: 'single' },
    );
    expect(catchUpDifference(base, later)).not.toBeNull();
    const fewerEvents = { ...base, events: base.events.slice(1) };
    expect(catchUpDifference(base, fewerEvents)).toMatch(/event counts differ/);
    const changedEvent = {
      ...base,
      events: [{ ...base.events[0], kind: 'other' }, ...base.events.slice(1)],
    } as typeof base;
    expect(catchUpDifference(base, changedEvent)).toBe('event 0 differs');
  });

  it('refuses commands out of order or after the target', () => {
    const script = standInScenario(MS_PER_HOUR);
    expect(() =>
      runCatchUp({ ...script, script: [...script.script].reverse() }, { kind: 'single' }),
    ).toThrow(/time order/);
    expect(() => runCatchUp({ ...script, target: T0 - 1 }, { kind: 'single' })).toThrow();
  });
});

// The sim's TypeScript lib has no timing APIs on purpose (rule 1); the test declares the one it uses.
declare const performance: { now(): number };

describe('performance', () => {
  // Budget: one advanceTo over 8 real weeks for a full galaxy (25 Commanders) with about 8,000
  // timer resolutions must finish within 2,000 ms, comfortably inside one API request.
  const BUDGET_MS = 2_000;

  it(`catches up 25 Commanders over 8 weeks within ${BUDGET_MS} ms`, () => {
    let state = start();
    const rng = createRng(rootSeed('performance'));
    for (let c = 0; c < 25; c++) {
      const owner = `cmdr-${c}`;
      // 40 one-shot timers spread across the 8 weeks.
      for (let i = 0; i < 40; i++) {
        state = must(
          scheduleTimer(
            state,
            {
              kind: 'survey',
              duration: gameDays(rng.nextInt(1, 56 * GAME_DAYS_PER_YEAR)),
              payload: { body: `body:b-${i}` },
              owner,
            },
            T0,
            timerKinds,
          ),
        ).state;
      }
      // A daily recurring timer (1 game year) and a 6-hourly one (3 game months).
      state = must(
        scheduleTimer(
          state,
          {
            kind: 'pulse',
            duration: gameYears(1),
            payload: { every: GAME_DAYS_PER_YEAR, left: 60 },
            owner,
          },
          T0,
          timerKinds,
        ),
      ).state;
      state = must(
        scheduleTimer(
          state,
          {
            kind: 'pulse',
            duration: gameMonths(3),
            payload: { every: GAME_DAYS_PER_YEAR / 4, left: 230 },
            owner,
          },
          T0,
          timerKinds,
        ),
      ).state;
    }
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    const started = performance.now();
    const result = advanceTo(state, T0 + 8 * WEEK, timerKinds);
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    const elapsed = performance.now() - started;
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const resolved = 25 * 40 + 25 * 57 + 25 * 225;
    expect(result.events.length).toBe(25 * 40);
    expect(resolved).toBeLessThan(tuning.engine.maxTimerResolutionsPerAdvance.value);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  }, 30_000);
});
