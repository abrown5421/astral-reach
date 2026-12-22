import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  applyCommand,
  defineCommand,
  defineCommandRegistry,
  type GameEvent,
} from '../commands/index.js';
import { createGalaxyState, GalaxyStateSchema, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import {
  gameDays,
  gameHours,
  gameMinutes,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  toRealMs,
} from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  advanceTo,
  cancelTimer,
  defineTimerKinds,
  nextTimerEnd,
  scheduleTimer,
  timerEndsAt,
  timerKind,
  type TimerKinds,
} from './index.js';

// Stand-in timer kinds (AR-0010 test plan).
const kinds: TimerKinds = defineTimerKinds({
  note: timerKind(z.object({ label: z.string() }), (state, timer) => ({
    state,
    events: [{ kind: 'note', data: { label: timer.payload.label } }],
  })),
  chain: timerKind(z.object({ remaining: z.number().int().min(0) }), (state, timer, { now }) => {
    const events = [{ kind: 'chain-step', data: { remaining: timer.payload.remaining } }];
    if (timer.payload.remaining === 0) return { state, events };
    const next = scheduleTimer(
      state,
      {
        kind: 'chain',
        duration: gameMinutes(10),
        payload: { remaining: timer.payload.remaining - 1 },
        owner: timer.owner,
      },
      now,
      kinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events };
  }),
  roll: timerKind(z.null(), (state, _timer, { rng }) => ({
    state,
    events: [{ kind: 'rolled', data: { value: rng.nextUint32() } }],
  })),
  runaway: timerKind(z.null(), (state, _timer, { now }) => {
    const next = scheduleTimer(state, { kind: 'runaway', duration: gameMinutes(0) }, now, kinds);
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: [] };
  }),
  mutate: timerKind(z.null(), (state) => {
    (state as { sequence: number }).sequence = 0;
    return { state, events: [] };
  }),
});

const T0 = 1_767_225_600_000;
const ME = 'cmdr-1';
const fresh = (): GalaxyState => createGalaxyState(rootSeed('timers'), 1, T0);

function schedule(
  state: GalaxyState,
  kind: string,
  duration: Parameters<typeof scheduleTimer>[1]['duration'],
  payload: unknown = null,
  now = T0,
): GalaxyState {
  const result = scheduleTimer(state, { kind, duration, payload, owner: ME }, now, kinds);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function advance(
  state: GalaxyState,
  now: number,
): { state: GalaxyState; events: readonly GameEvent[] } {
  const result = advanceTo(state, now, kinds);
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

const labels = (events: readonly GameEvent[]) =>
  events.map((e) => (e.data as { label?: string }).label ?? e.kind);

describe('scheduling', () => {
  it('converts game time to real milliseconds once and keeps timers in order', () => {
    let state = fresh();
    state = schedule(state, 'note', gameHours(3), { label: 'a' });
    state = schedule(state, 'note', gameHours(1), { label: 'b' });
    expect(state.timers.map((t) => [t.id, t.duration])).toEqual([
      ['timer-1', toRealMs(gameHours(1))],
      ['timer-0', toRealMs(gameHours(3))],
    ]);
    expect(nextTimerEnd(state)).toBe(T0 + toRealMs(gameHours(1)));
    expect(GalaxyStateSchema.safeParse(state).success).toBe(true);
  });

  it('rejects unknown kinds, bad payloads and bad times', () => {
    const state = fresh();
    const unknown = scheduleTimer(state, { kind: 'warp', duration: gameHours(1) }, T0, kinds);
    expect(!unknown.ok && unknown.error.code).toBe('UNKNOWN_TIMER_KIND');
    const payload = scheduleTimer(
      state,
      { kind: 'note', duration: gameHours(1), payload: { label: 5 } },
      T0,
      kinds,
    );
    expect(!payload.ok && payload.error.code).toBe('INVALID_PAYLOAD');
    const time = scheduleTimer(state, { kind: 'roll', duration: gameHours(1) }, T0 + 0.5, kinds);
    expect(!time.ok && time.error.code).toBe('INVALID_TIME');
  });

  it('works from inside a command handler', () => {
    const start = defineCommand(
      'start-survey',
      { hours: z.number().int().min(1) },
      (state, { hours }, { now, commanderId }) => {
        const result = scheduleTimer(
          state,
          {
            kind: 'note',
            duration: gameHours(hours),
            payload: { label: 'survey' },
            owner: commanderId,
          },
          now,
          kinds,
        );
        return result.ok ? { state: result.state, events: [] } : { state, events: [] };
      },
    );
    const registry = defineCommandRegistry([start]);
    const applied = applyCommand(
      registry,
      fresh(),
      { type: 'start-survey', hours: 6 },
      { now: T0, commanderId: ME },
    );
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const done = advance(applied.state, T0 + MS_PER_HOUR);
    expect(done.events.map((e) => [e.kind, e.commanderId])).toEqual([['note', ME]]);
  });
});

describe('resolution order', () => {
  it('resolves by end time, ties by creation order', () => {
    let state = fresh();
    state = schedule(state, 'note', gameHours(3), { label: 'late' });
    state = schedule(state, 'note', gameHours(1), { label: 'tie-first' });
    state = schedule(state, 'note', gameHours(1), { label: 'tie-second' });
    state = schedule(state, 'note', gameDays(30), { label: 'future' });
    const result = advance(state, T0 + MS_PER_HOUR);
    expect(labels(result.events)).toEqual(['tie-first', 'tie-second', 'late']);
    expect(result.state.timers.map((t) => (t.payload as { label: string }).label)).toEqual([
      'future',
    ]);
    expect(result.state.advancedTo).toBe(T0 + MS_PER_HOUR);
  });

  it('resolves each timer at its own end time', () => {
    const state = schedule(fresh(), 'note', gameHours(2), { label: 'x' });
    const result = advance(state, T0 + 5 * MS_PER_HOUR);
    expect(result.events[0]?.at).toBe(T0 + toRealMs(gameHours(2)));
  });

  it('handles a stored list that is out of order', () => {
    let state = schedule(fresh(), 'note', gameHours(1), { label: 'first' });
    state = schedule(state, 'note', gameHours(2), { label: 'second' });
    const shuffled = { ...state, timers: [...state.timers].reverse() };
    expect(labels(advance(shuffled, T0 + MS_PER_HOUR).events)).toEqual(['first', 'second']);
  });
});

describe('chains', () => {
  it('resolves a chain of timers spawning timers within one call', () => {
    const state = schedule(fresh(), 'chain', gameMinutes(10), { remaining: 5 });
    const result = advance(state, T0 + MS_PER_HOUR);
    expect(result.events.map((e) => (e.data as { remaining: number }).remaining)).toEqual([
      5, 4, 3, 2, 1, 0,
    ]);
    const times = result.events.map((e) => e.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(result.state.timers).toEqual([]);
  });

  it('leaves later links pending', () => {
    const state = schedule(fresh(), 'chain', gameMinutes(10), { remaining: 5 });
    const end = T0 + 3 * toRealMs(gameMinutes(10));
    const result = advance(state, end);
    expect(result.events).toHaveLength(3);
    expect(result.state.timers).toHaveLength(1);
  });
});

describe('idempotence and monotonicity', () => {
  it('changes nothing when called again with the same now, or an earlier one', () => {
    let state = schedule(fresh(), 'chain', gameMinutes(10), { remaining: 3 });
    state = schedule(state, 'note', gameDays(30), { label: 'later' });
    const once = advance(state, T0 + MS_PER_MINUTE * 5);
    const twice = advance(once.state, T0 + MS_PER_MINUTE * 5);
    expect(twice.state).toEqual(once.state);
    expect(twice.events).toEqual([]);
    const earlier = advance(once.state, T0);
    expect(earlier.state).toBe(once.state);
    expect(earlier.events).toEqual([]);
  });

  it('gives the same result however the time is split', () => {
    let state = schedule(fresh(), 'chain', gameMinutes(10), { remaining: 20 });
    state = schedule(state, 'roll', gameHours(5));
    state = schedule(state, 'roll', gameHours(5));
    state = schedule(state, 'note', gameDays(1), { label: 'day' });
    const target = T0 + 2 * MS_PER_HOUR;
    const big = advance(state, target);
    let stepped = state;
    const steppedEvents: GameEvent[] = [];
    for (let t = T0; t <= target; t += 7 * MS_PER_MINUTE + 13) {
      const r = advance(stepped, t);
      stepped = r.state;
      steppedEvents.push(...r.events);
    }
    const last = advance(stepped, target);
    steppedEvents.push(...last.events);
    expect(last.state).toEqual(big.state);
    expect(steppedEvents).toEqual(big.events);
  });

  it('gives each timer its own random stream', () => {
    let state = schedule(fresh(), 'roll', gameHours(1));
    state = schedule(state, 'roll', gameHours(1));
    const values = advance(state, T0 + MS_PER_HOUR).events.map(
      (e) => (e.data as { value: number }).value,
    );
    expect(values[0]).not.toBe(values[1]);
  });
});

describe('cancelling', () => {
  it('removes a pending timer', () => {
    let state = schedule(fresh(), 'note', gameHours(1), { label: 'keep' });
    state = schedule(state, 'note', gameHours(1), { label: 'drop' });
    const cancelled = cancelTimer(state, 'timer-1');
    expect(cancelled.timer?.id).toBe('timer-1');
    expect(labels(advance(cancelled.state, T0 + MS_PER_HOUR).events)).toEqual(['keep']);
    expect(cancelTimer(state, 'timer-99')).toEqual({ state, timer: null });
  });
});

describe('safety and errors', () => {
  it('stops a runaway chain with a typed error', () => {
    const state = schedule(fresh(), 'runaway', gameMinutes(0));
    const result = advanceTo(state, T0, kinds, { maxResolutions: 50 });
    expect(!result.ok && result.error.code).toBe('RESOLUTION_LIMIT');
    expect(tuning.engine.maxTimerResolutionsPerAdvance.value).toBeGreaterThan(0);
    const viaTuning = advanceTo(state, T0, kinds);
    expect(!viaTuning.ok && viaTuning.error.code).toBe('RESOLUTION_LIMIT');
  });

  it('reports unknown kinds, invalid payloads and mutating resolvers', () => {
    const base = schedule(fresh(), 'note', gameHours(1), { label: 'x' });
    const timer = base.timers[0];
    if (!timer) throw new Error('no timer');
    const unknown = advanceTo(
      { ...base, timers: [{ ...timer, kind: 'warp' }] },
      T0 + MS_PER_HOUR,
      kinds,
    );
    expect(!unknown.ok && unknown.error.code).toBe('UNKNOWN_TIMER_KIND');
    const payload = advanceTo(
      { ...base, timers: [{ ...timer, payload: { label: 5 } }] },
      T0 + MS_PER_HOUR,
      kinds,
    );
    expect(!payload.ok && payload.error.code).toBe('INVALID_PAYLOAD');
    const mutating = schedule(fresh(), 'mutate', gameMinutes(1));
    const mutated = advanceTo(mutating, T0 + MS_PER_HOUR, kinds);
    expect(!mutated.ok && mutated.error.code).toBe('RESOLVER_ERROR');
    expect(advanceTo(base, T0 + 0.5, kinds).ok).toBe(false);
  });

  it('end times are start plus duration', () => {
    const state = schedule(fresh(), 'note', gameHours(1), { label: 'x' }, T0 + 42);
    const timer = state.timers[0];
    expect(timer && timerEndsAt(timer)).toBe(T0 + 42 + toRealMs(gameHours(1)));
  });
});
