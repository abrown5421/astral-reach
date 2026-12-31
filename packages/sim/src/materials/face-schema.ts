// A deposit's stored face (AR-0155): what was left of its accessible face after the last
// extraction, and when. Kept apart from the rules so the galaxy state can import it.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/duration.js';

export const DepositFaceSchema = z.strictObject({
  /** kg of the accessible face left at `asOf`. */
  kg: z.number().min(0),
  asOf: RealTimestampSchema,
});
export type DepositFace = z.infer<typeof DepositFaceSchema>;
