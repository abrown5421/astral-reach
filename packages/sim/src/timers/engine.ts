// The lazy timer engine (0002, CLAUDE.md architecture rule 7). Nothing runs while players are
// away: `advanceTo(state, now)` resolves every timer that has ended by `now`, earliest first (ties
// by creation sequence), each as if at its own end time. Resolvers may schedule more timers; any
// that also end by `now` resolve in the same call, in order.
//
// A resolver's outcome depends only on the state, the timer, the galaxy seed and the end time
// (its RNG stream comes from the timer's ID through the pinned generator), so results never
// depend on when advanceTo happens to be called.

import { z } from 'zod';
import type { EventInput, GameEvent } from '../commands/index.js';
import { GameEventSchema } from '../commands/index.js';
import { GalaxyStateSchema, nextId, type GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import type { Rng } from '../rng/index.js';
import { gameDateAt, RealTimestampSchema, toRealMs, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { deepFreeze } from '../util/freeze.js';
import { compareTimers, TimerSchema, timerEndsAt, type Timer } from './schema.js';

/** What a resolver is given besides the state and timer. */
export interface TimerContext {
  /** The timer's end time (epoch ms): the moment it resolves "at". */
  readonly now: number;
  /** The timer's own random stream. */
  readonly rng: Rng;
}

/** One kind of timer: its payload schema and its pure resolver. */
export interface TimerKind<Payload extends z.ZodType = z.ZodType> {
  readonly payload: Payload;
  readonly resolve: (
    state: GalaxyState,
    timer: Timer & { readonly payload: z.output<Payload> },
    context: TimerContext,
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
}

export type TimerKinds = Readonly<Record<string, TimerKind>>;

/** Declares a timer kind with a typed payload. */
export function timerKind<Payload extends z.ZodType>(
  payload: Payload,
  resolve: TimerKind<Payload>['resolve'],
): TimerKind {
  return { payload, resolve: resolve as TimerKind['resolve'] };
}

/** Freezes a set of timer kinds. Later epics register their kinds this way. */
export function defineTimerKinds(kinds: Record<string, TimerKind>): TimerKinds {
  return Object.freeze({ ...kinds });
}

/** Why scheduling or advancing failed. */
export interface TimerError {
  readonly code:
    | 'INVALID_TIME'
    | 'UNKNOWN_TIMER_KIND'
    | 'INVALID_PAYLOAD'
    | 'RESOLVER_ERROR'
    | 'INVALID_STATE'
    | 'RESOLUTION_LIMIT';
  readonly message: string;
  readonly timerId?: string;
  readonly issues?: readonly z.core.$ZodIssue[];
}

export type TimerResult<T> =
  ({ readonly ok: true } & T) | { readonly ok: false; readonly error: TimerError };

function insertInOrder(timers: readonly Timer[], timer: Timer): Timer[] {
  let low = 0;
  let high = timers.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareTimers(timers[mid] as Timer, timer) <= 0) low = mid + 1;
    else high = mid;
  }
  return [...timers.slice(0, low), timer, ...timers.slice(low)];
}

/**
 * Schedules a timer starting at `now` for a game-time `duration` (converted once to real
 * milliseconds). Returns the new state and the timer; the input state is not changed.
 */
export function scheduleTimer(
  state: GalaxyState,
  timer: {
    readonly kind: string;
    readonly duration: GameDuration;
    readonly payload?: unknown;
    readonly owner?: string | null;
  },
  now: number,
  kinds: TimerKinds,
): TimerResult<{ readonly state: GalaxyState; readonly timer: Timer }> {
  if (!RealTimestampSchema.safeParse(now).success) {
    return {
      ok: false,
      error: { code: 'INVALID_TIME', message: `now must be integer epoch ms (got ${now}).` },
    };
  }
  const kind = Object.hasOwn(kinds, timer.kind) ? kinds[timer.kind] : undefined;
  if (!kind) {
    return {
      ok: false,
      error: { code: 'UNKNOWN_TIMER_KIND', message: `Unknown timer kind "${timer.kind}".` },
    };
  }
  const payload = kind.payload.safeParse(timer.payload ?? null);
  if (!payload.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PAYLOAD',
        message: `Invalid payload for timer kind "${timer.kind}".`,
        issues: payload.error.issues,
      },
    };
  }
  const sequence = state.sequence;
  const next = nextId(state, 'timer');
  const created = TimerSchema.parse({
    id: next.id,
    kind: timer.kind,
    startedAt: now,
    duration: toRealMs(timer.duration),
    payload: payload.data,
    owner: timer.owner ?? null,
    sequence,
  });
  return {
    ok: true,
    state: { ...next.state, timers: insertInOrder(state.timers, created) },
    timer: created,
  };
}

/** Removes a pending timer. Returns the new state and the removed timer, or null if it wasn't pending. */
export function cancelTimer(
  state: GalaxyState,
  timerId: string,
): { readonly state: GalaxyState; readonly timer: Timer | null } {
  const timer = state.timers.find((t) => t.id === timerId) ?? null;
  if (!timer) return { state, timer: null };
  return { state: { ...state, timers: state.timers.filter((t) => t.id !== timerId) }, timer };
}

/** When the next pending timer ends, or null if none are pending. */
export function nextTimerEnd(state: GalaxyState): number | null {
  const first = state.timers[0];
  return first ? timerEndsAt(first) : null;
}

/**
 * Resolves every timer that ends at or before `now`, in order, and moves the state's time to
 * `now`. Calling it again with the same `now` changes nothing; an earlier `now` is a no-op.
 */
export function advanceTo(
  state: GalaxyState,
  now: number,
  kinds: TimerKinds,
  options: { readonly maxResolutions?: number } = {},
): TimerResult<{ readonly state: GalaxyState; readonly events: readonly GameEvent[] }> {
  if (!RealTimestampSchema.safeParse(now).success) {
    return {
      ok: false,
      error: { code: 'INVALID_TIME', message: `now must be integer epoch ms (got ${now}).` },
    };
  }
  if (now < state.advancedTo) return { ok: true, state, events: [] };

  const generator = GENERATORS.generatorFor(state.generatorVersion);
  if (!generator.ok)
    return { ok: false, error: { code: 'INVALID_STATE', message: generator.error.message } };
  const limit = options.maxResolutions ?? tuning.engine.maxTimerResolutionsPerAdvance.value;

  const sorted = state.timers.every(
    (t, i, all) => i === 0 || compareTimers(all[i - 1] as Timer, t) <= 0,
  );
  let current: GalaxyState = sorted
    ? state
    : { ...state, timers: [...state.timers].sort(compareTimers) };
  const events: GameEvent[] = [];
  let resolved = 0;

  for (;;) {
    const timer = current.timers[0];
    if (!timer || timerEndsAt(timer) > now) break;
    if (resolved >= limit) {
      return {
        ok: false,
        error: {
          code: 'RESOLUTION_LIMIT',
          timerId: timer.id,
          message: `advanceTo stopped after ${limit} timer resolutions (a runaway chain?).`,
        },
      };
    }
    resolved++;

    const endsAt = timerEndsAt(timer);
    const kind = Object.hasOwn(kinds, timer.kind) ? kinds[timer.kind] : undefined;
    if (!kind) {
      return {
        ok: false,
        error: {
          code: 'UNKNOWN_TIMER_KIND',
          timerId: timer.id,
          message: `No resolver for timer kind "${timer.kind}".`,
        },
      };
    }
    const payload = kind.payload.safeParse(timer.payload);
    if (!payload.success) {
      return {
        ok: false,
        error: {
          code: 'INVALID_PAYLOAD',
          timerId: timer.id,
          message: `Timer ${timer.id} has an invalid payload.`,
          issues: payload.error.issues,
        },
      };
    }

    const input: GalaxyState = deepFreeze({
      ...current,
      timers: current.timers.slice(1),
      advancedTo: endsAt,
    });
    const rng = generator.generator.rng(
      generator.generator.seeds.stream(state.seed, 'timer', timer.id),
    );
    let outcome: ReturnType<TimerKind['resolve']>;
    try {
      outcome = kind.resolve(input, { ...timer, payload: payload.data }, { now: endsAt, rng });
    } catch (error) {
      return {
        ok: false,
        error: {
          code: 'RESOLVER_ERROR',
          timerId: timer.id,
          message: `Timer ${timer.id} (${timer.kind}) failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      };
    }

    const gameDate = gameDateAt(state.createdAt, endsAt);
    for (const event of outcome.events) {
      const full = GameEventSchema.safeParse({
        kind: event.kind,
        data: event.data ?? null,
        at: endsAt,
        gameDate,
        commanderId: event.commanderId === undefined ? timer.owner : event.commanderId,
      });
      if (!full.success) {
        return {
          ok: false,
          error: {
            code: 'RESOLVER_ERROR',
            timerId: timer.id,
            message: `Timer ${timer.id} emitted an invalid event.`,
            issues: full.error.issues,
          },
        };
      }
      events.push(full.data);
    }
    current = outcome.state;
  }

  const final = { ...current, advancedTo: now };
  const checked = GalaxyStateSchema.safeParse(final);
  if (!checked.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_STATE',
        message: 'A resolver returned an invalid state.',
        issues: checked.error.issues,
      },
    };
  }
  return { ok: true, state: final, events };
}
