// The server clock (AR-0014): the only place in the API that reads the system clock. Every
// request gets "now" from here and passes it into the sim (architecture rules 1 and 7).
//
// Local and test builds may add a dev clock offset (0051), supplied by E04 through `offset`.
// Staging and production always use real time: the offset source is ignored there, so one clock
// holds for everyone (shared-galaxy rule 1).

import { AsyncLocalStorage } from 'node:async_hooks';
import type { AppEnv } from './settings.js';

/** Integer milliseconds since the Unix epoch, as the sim's RealTimestamp expects. */
export type ServerNow = () => number;

/** Returns the dev clock offset in milliseconds: a whole number, zero or more (time only skips forward). */
export type ClockOffset = () => number;

export interface ServerClockOptions {
  readonly appEnv: AppEnv;
  /** The dev clock offset source (E04). Ignored in staging and production. */
  readonly offset?: ClockOffset;
  /** Reads the system clock. Defaults to `Date.now`; tests pass a fixed one. */
  readonly readSystemClock?: () => number;
}

/** Thrown when the system clock or the offset source returns something unusable. */
export class ClockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClockError';
  }
}

/** Whether a dev clock offset may apply in this environment. */
export function offsetAllowed(appEnv: AppEnv): boolean {
  return appEnv === 'local' || appEnv === 'test';
}

export const readSystemClock = (): number => Date.now();

// The dev clock (AR-0040): the stored offset is read once per request and carried through that
// request's async work, so the clock stays a plain synchronous function and nothing is kept
// between requests (architecture rule 4).
const requestOffsets = new AsyncLocalStorage<{ readonly offset: number }>();

/** The dev clock offset for the current request; 0 outside a request or with no dev clock. */
export const requestClockOffset: ClockOffset = () => requestOffsets.getStore()?.offset ?? 0;

/** Runs `fn` (and the async work it starts) with `offset` as the request's dev clock offset. */
export function withClockOffset<T>(offset: number, fn: () => T): T {
  return requestOffsets.run({ offset }, fn);
}

export function createServerClock(options: ServerClockOptions): ServerNow {
  const read = options.readSystemClock ?? readSystemClock;
  const offset = offsetAllowed(options.appEnv) ? options.offset : undefined;
  return () => {
    const real = read();
    if (!Number.isSafeInteger(real) || real < 0) {
      throw new ClockError(`The system clock returned ${String(real)}, not integer milliseconds.`);
    }
    if (offset === undefined) return real;
    const skip = offset();
    if (!Number.isSafeInteger(skip) || skip < 0) {
      throw new ClockError(
        `The dev clock offset must be a whole number of milliseconds, zero or more; got ${String(skip)}.`,
      );
    }
    const now = real + skip;
    if (!Number.isSafeInteger(now)) {
      throw new ClockError('The dev clock offset pushes the time past the largest safe integer.');
    }
    return now;
  };
}
