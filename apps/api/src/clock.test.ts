import { describe, expect, it } from 'vitest';
import {
  ClockError,
  createServerClock,
  offsetAllowed,
  readSystemClock,
  requestClockOffset,
  withClockOffset,
} from './clock.js';
import type { AppEnv } from './settings.js';

const REAL = 1_766_000_000_000;
const SIX_HOURS = 6 * 60 * 60 * 1000;
const fixed = () => REAL;

describe('createServerClock', () => {
  it('returns the system clock when there is no offset source', () => {
    for (const appEnv of ['local', 'test', 'staging', 'production'] as const) {
      expect(createServerClock({ appEnv, readSystemClock: fixed })()).toBe(REAL);
    }
  });

  it('adds the offset in local and test', () => {
    for (const appEnv of ['local', 'test'] as const) {
      const now = createServerClock({ appEnv, readSystemClock: fixed, offset: () => SIX_HOURS });
      expect(now()).toBe(REAL + SIX_HOURS);
    }
  });

  it('never applies the offset in staging or production, and never calls it', () => {
    for (const appEnv of ['staging', 'production'] as const) {
      let called = false;
      const now = createServerClock({
        appEnv,
        readSystemClock: fixed,
        offset: () => {
          called = true;
          return SIX_HOURS;
        },
      });
      expect(now()).toBe(REAL);
      expect(called).toBe(false);
    }
  });

  it('reads the offset on every call, so a skip takes effect at once', () => {
    let skip = 0;
    const now = createServerClock({ appEnv: 'test', readSystemClock: fixed, offset: () => skip });
    expect(now()).toBe(REAL);
    skip = SIX_HOURS;
    expect(now()).toBe(REAL + SIX_HOURS);
  });

  it('rejects an offset that is negative, fractional or not a number', () => {
    for (const bad of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const now = createServerClock({ appEnv: 'local', readSystemClock: fixed, offset: () => bad });
      expect(now).toThrow(ClockError);
    }
  });

  it('rejects an offset that overflows the safe integer range', () => {
    const now = createServerClock({
      appEnv: 'local',
      readSystemClock: fixed,
      offset: () => Number.MAX_SAFE_INTEGER,
    });
    expect(now).toThrow(ClockError);
  });

  it('rejects a system clock that is not integer milliseconds', () => {
    for (const bad of [1.5, -1, Number.NaN]) {
      expect(createServerClock({ appEnv: 'production', readSystemClock: () => bad })).toThrow(
        ClockError,
      );
    }
  });

  it('defaults to the real system clock', () => {
    const before = readSystemClock();
    const now = createServerClock({ appEnv: 'production' })();
    expect(Number.isSafeInteger(now)).toBe(true);
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now - before).toBeLessThan(60_000);
  });
});

describe('offsetAllowed', () => {
  it('is true only for local and test', () => {
    const allowed: Record<AppEnv, boolean> = {
      local: true,
      test: true,
      staging: false,
      production: false,
    };
    for (const [appEnv, expected] of Object.entries(allowed)) {
      expect(offsetAllowed(appEnv as AppEnv)).toBe(expected);
    }
  });
});

describe('the per-request dev clock offset (AR-0040)', () => {
  it('is zero outside a request and carries through async work inside one', async () => {
    expect(requestClockOffset()).toBe(0);
    const seen = await withClockOffset(5000, async () => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      return requestClockOffset();
    });
    expect(seen).toBe(5000);
    expect(requestClockOffset()).toBe(0);
  });

  it('keeps two concurrent requests apart', async () => {
    const read = (offset: number) =>
      withClockOffset(offset, async () => {
        await new Promise((resolve) => setTimeout(resolve, offset === 1 ? 5 : 1));
        return requestClockOffset();
      });
    expect(await Promise.all([read(1), read(2)])).toEqual([1, 2]);
  });
});
