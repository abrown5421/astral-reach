// A controllable clock for API tests (AR-0016), wired through the server clock's hooks (AR-0014):
// the system clock reads a fixed start, and the dev clock offset carries every move. Time only
// moves forward, as it does for the dev clock.

import { createServerClock, requestClockOffset, type ServerNow } from '../clock.js';

/** 2026-01-01T00:00:00Z: a fixed, readable start so test output is stable. */
export const TEST_CLOCK_START = 1_767_225_600_000;

/**
 * 2100-01-01T00:00:00Z: for tests whose documents expire through a TTL index (rate-limit counters,
 * refresh tokens). MongoDB's TTL monitor deletes by real time, so documents dated on the default
 * clock (already past) can vanish mid-test; dated from here they never do.
 */
export const TTL_SAFE_CLOCK_START = 4_102_444_800_000;

export interface TestClock {
  /** The time the app sees right now. */
  now(): number;
  /** Moves the clock forward by `ms` (a whole number, zero or more). */
  advance(ms: number): void;
  /** Moves the clock to `at`, which must not be earlier than the current time. */
  set(at: number): void;
  /** The server clock to hand to `createApp`. */
  readonly serverNow: ServerNow;
}

export function createTestClock(start: number = TEST_CLOCK_START): TestClock {
  if (!Number.isSafeInteger(start) || start < 0) {
    throw new Error(`A test clock starts at integer milliseconds; got ${start}.`);
  }
  let offset = 0;
  const serverNow = createServerClock({
    appEnv: 'test',
    readSystemClock: () => start,
    // The test clock's own moves, plus the dev clock offset inside a request (AR-0040).
    offset: () => offset + requestClockOffset(),
  });
  const clock: TestClock = {
    now: () => serverNow(),
    advance(ms) {
      if (!Number.isSafeInteger(ms) || ms < 0) {
        throw new Error(`The test clock only moves forward by whole milliseconds; got ${ms}.`);
      }
      offset += ms;
    },
    set(at) {
      clock.advance(at - clock.now());
    },
    serverNow,
  };
  return clock;
}
