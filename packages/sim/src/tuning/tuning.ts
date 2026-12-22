// The tuning registry: every provisional or settled number the rules use (0090 T2).
//
// Add entries with the ticket that needs them, grouped by area. Each one carries its unit, a short
// description, and the numbers question it belongs to until a decision settles it. Values that
// change generation belong to the generator version (AR-0006).

import { gameYears, GameDurationSchema } from '../time/index.js';
import { defineTuning, entry } from './define.js';

export const tuning = defineTuning({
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
