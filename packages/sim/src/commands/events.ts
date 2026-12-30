// Events (AR-0009): what commands and timers report. They feed readouts, reports, warnings and text.
// Each Commander's recent events are kept in the galaxy for the "while you were away" report
// (AR-0098, views/event-log.ts).

import { z } from 'zod';
import { CommanderIdSchema } from '../galaxy/ids.js';
import { GameDateSchema, RealTimestampSchema } from '../time/index.js';

/** What happened, when (real and game time), and which Commander it concerns (null: no one in particular). */
export const GameEventSchema = z.object({
  kind: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
  data: z.unknown(),
  at: RealTimestampSchema,
  gameDate: GameDateSchema,
  commanderId: CommanderIdSchema.nullable(),
});
export type GameEvent = z.infer<typeof GameEventSchema>;

/** An event as a handler emits it; the framework adds the times and, by default, the acting Commander. */
export interface EventInput {
  readonly kind: string;
  readonly data?: unknown;
  /** Defaults to the acting Commander; `null` for events that concern no one in particular. */
  readonly commanderId?: string | null;
}
