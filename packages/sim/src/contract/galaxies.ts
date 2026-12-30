// Galaxy summaries (AR-0091): what a list of galaxies shows (My galaxies, AR-0099) without
// loading whole galaxies. Never the seed (0009: seeds are hidden).

import { z } from 'zod';
import { CommanderIdSchema, GalaxyIdSchema, GalaxyStatusSchema } from '../galaxy/index.js';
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

/** One of the account's galaxies (AR-0099): its summary and the account's Commander there. */
export const MyGalaxySchema = GalaxySummarySchema.extend({
  commanderId: CommanderIdSchema,
  /** When the Commander joined. */
  joinedAt: RealTimestampSchema,
}).strict();
export type MyGalaxy = z.infer<typeof MyGalaxySchema>;

/** `GET /api/galaxies`: the signed-in account's galaxies, newest first. */
export const MyGalaxiesResponseSchema = z.strictObject({ galaxies: z.array(MyGalaxySchema) });
export type MyGalaxiesResponse = z.infer<typeof MyGalaxiesResponseSchema>;
