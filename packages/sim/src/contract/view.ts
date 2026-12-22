// The API ↔ web contract for Commander views (AR-0019). Zod only: the web client and the API both
// import these schemas, so the shape is defined once (architecture rule 8).

import { z } from 'zod';
import { GameEventSchema } from '../commands/index.js';
import { GameDateSchema, RealTimestampSchema } from '../time/index.js';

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
});

/** Events as a Commander receives them (already filtered to what they may perceive). */
export const VisibleEventsSchema = z.array(GameEventSchema);
