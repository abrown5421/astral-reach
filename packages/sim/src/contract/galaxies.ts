// Galaxy summaries (AR-0091): what a list of galaxies shows (My galaxies, AR-0099) without
// loading whole galaxies. Never the seed (0009: seeds are hidden).

import { z } from 'zod';
import { GalaxyIdSchema, GalaxyStatusSchema } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';

export const GalaxySummarySchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  /** The galaxy's generated name. */
  name: z.string().min(1),
  status: GalaxyStatusSchema,
  commanderCount: z.number().int().nonnegative(),
  /** When the galaxy started. */
  createdAt: RealTimestampSchema,
  /** When its enrollment window ends (or ended). */
  windowEndsAt: RealTimestampSchema,
});
export type GalaxySummary = z.infer<typeof GalaxySummarySchema>;
