// Stored timers (0002, AR-0010). Kept apart from engine.ts so galaxy/state.ts can use the schema
// without an import cycle.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';

/** A pending timer. Durations are real milliseconds, converted once from game time when scheduled. */
export const TimerSchema = z.object({
  id: z.string().regex(/^timer-\d+$/),
  kind: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
  /** Real time it started (epoch ms). */
  startedAt: RealTimestampSchema,
  /** Real milliseconds it runs for. */
  duration: z.number().int().min(0),
  payload: z.unknown(),
  /** The Commander it belongs to, or null for galaxy timers. */
  owner: z.string().min(1).nullable(),
  /** The galaxy sequence number when it was scheduled: breaks ties between equal end times. */
  sequence: z.number().int().min(0),
});
export type Timer = z.infer<typeof TimerSchema>;

/** When a timer ends (epoch ms). */
export const timerEndsAt = (timer: Timer): number => timer.startedAt + timer.duration;

/** Resolution order: end time, then creation sequence. */
export const compareTimers = (a: Timer, b: Timer): number =>
  timerEndsAt(a) - timerEndsAt(b) || a.sequence - b.sequence;
