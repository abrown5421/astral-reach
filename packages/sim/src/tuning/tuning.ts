// The tuning registry: every provisional or settled number the rules use (0090 T2).
//
// Add entries with the ticket that needs them, grouped by area. Each one carries its unit, a short
// description, and the numbers question it belongs to until a decision settles it. Values that
// change generation belong to the generator version (AR-0006).

import { gameYears, GameDurationSchema } from '../time/index.js';
import { z } from 'zod';
import { defineTuning, entry } from './define.js';

export const tuning = defineTuning({
  engine: {
    maxTimerResolutionsPerAdvance: entry({
      schema: z.number().int().min(1),
      value: 10_000,
      unit: 'count',
      description:
        'Safety limit: the most timers one advanceTo call may resolve before returning a typed error instead of looping forever.',
      source: { engine: 'AR-0010' },
    }),
    maxRequestBodyBytes: entry({
      schema: z.number().int().min(1024),
      value: 100 * 1024,
      unit: 'bytes',
      description:
        'The largest JSON request body the API accepts; larger bodies get 413. Commands are small, so 100 KiB leaves wide room.',
      source: { engine: 'AR-0013' },
    }),
    commandAttempts: entry({
      schema: z.number().int().min(1).max(20),
      value: 5,
      unit: 'count',
      description:
        'How many times the command path loads, applies and saves before giving up on a galaxy that keeps changing underneath it (409).',
      source: { engine: 'AR-0020' },
    }),
  },
  lifecycle: {
    neglectGracePeriod: entry({
      schema: GameDurationSchema,
      value: gameYears(3),
      unit: 'gameDuration',
      description:
        'How long a Commander can be away before neglect decay starts (about 3 real days, 0013).',
      source: { question: 'Q117' },
    }),
  },
});

export type Tuning = typeof tuning;
