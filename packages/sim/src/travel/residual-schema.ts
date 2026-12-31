// Residual ore's stored shape (AR-0151): what's left in a system after someone took some, and when.
// Kept apart from the rules so the galaxy state can import it.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/duration.js';

export const ResidualOreSchema = z.strictObject({
  /** kg left at `asOf`; it regrows to the floor from there. */
  kg: z.number().min(0),
  asOf: RealTimestampSchema,
});
export type ResidualOre = z.infer<typeof ResidualOreSchema>;
