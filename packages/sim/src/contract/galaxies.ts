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

/**
 * One past civilization in the account's Chronicle (AR-0128; 0082 56f): where it was, how it ended
 * and what it became. History and fates only: nothing that gives an advantage carries over.
 */
export const ChronicleEntrySchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  galaxyName: z.string().min(1),
  commanderId: CommanderIdSchema,
  joinedAt: RealTimestampSchema,
  endedAt: RealTimestampSchema,
  fate: z.enum(['fallen', 'retired']),
  /** The Successor or Heir State it became. */
  civilizationId: z.string().regex(/^civilization-\d+$/),
});
export type ChronicleEntry = z.infer<typeof ChronicleEntrySchema>;

/** `GET /api/me/chronicle`: the account's past civilizations, newest ended first. */
export const ChronicleResponseSchema = z.strictObject({ entries: z.array(ChronicleEntrySchema) });
export type ChronicleResponse = z.infer<typeof ChronicleResponseSchema>;

/** `GET /api/galaxies`: the signed-in account's galaxies, newest first. */
export const MyGalaxiesResponseSchema = z.strictObject({ galaxies: z.array(MyGalaxySchema) });
export type MyGalaxiesResponse = z.infer<typeof MyGalaxiesResponseSchema>;
