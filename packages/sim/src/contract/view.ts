// The API ↔ web contract for Commander views (AR-0019). Zod only: the web client and the API both
// import these schemas, so the shape is defined once (architecture rule 8).

import { z } from 'zod';
import { GameEventSchema } from '../commands/index.js';
import { CommanderStartSchema, CommanderStatusSchema } from '../galaxy/index.js';
import { GameDateSchema, RealTimestampSchema } from '../time/index.js';
import { InlineTextsSchema } from './text.js';

/** The envelope every view has; the registered parts fill `parts`. */
export const CommanderViewEnvelopeSchema = z.object({
  galaxyId: z.string(),
  commanderId: z.string(),
  /** The real time (epoch ms) the view was computed for. */
  computedAt: RealTimestampSchema,
  /** The game date at that time. */
  gameDate: GameDateSchema,
});

/** The galaxy information every Commander may see. */
export const GalaxyInfoPartSchema = z.strictObject({
  galaxyId: z.string(),
  createdAt: RealTimestampSchema,
  commanderCount: z.number().int().min(0),
});

/** The acting Commander's own identity. */
export const SelfPartSchema = z.strictObject({
  id: z.string(),
  joinedAt: RealTimestampSchema,
  /** `ownerless` once the account behind it is gone (0112). */
  status: CommanderStatusSchema,
  /** The starting region and its arrival system (AR-0092), or null if placed without one. */
  start: CommanderStartSchema.nullable(),
});

/** Events as a Commander receives them (already filtered to what they may perceive). */
export const VisibleEventsSchema = z.array(GameEventSchema);

/**
 * The "while you were away" report (AR-0098; 0096 Y7): the Commander's events since their stored
 * last visit, oldest first (at most the event log's limit). Empty when nothing happened.
 */
export const ReportPartSchema = z.strictObject({
  /** The last visit the report counts from (epoch ms). */
  since: RealTimestampSchema,
  events: VisibleEventsSchema,
});
export type ReportPart = z.infer<typeof ReportPartSchema>;

/**
 * A Commander's view as the API sends it. `parts` depends on the server's registered view parts;
 * check a part with its own schema (e.g. `GalaxyInfoPartSchema`). `texts` holds the view's short
 * text (AR-0066), keyed by the slot IDs parts refer to.
 */
export const CommanderViewBodySchema = CommanderViewEnvelopeSchema.extend({
  parts: z.record(z.string(), z.unknown()),
  texts: InlineTextsSchema,
}).strict();
export type CommanderViewBody = z.infer<typeof CommanderViewBodySchema>;

/**
 * `GET /api/galaxies/:galaxyId/view` (AR-0021): the acting Commander's view, advanced to the time in
 * `view.computedAt`.
 */
export const ViewResponseSchema = z.strictObject({ view: CommanderViewBodySchema });
export type ViewResponse = z.infer<typeof ViewResponseSchema>;
