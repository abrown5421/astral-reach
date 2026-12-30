// Begin Expedition (AR-0093; 0009, 0096): `POST /api/expeditions` places the signed-in player's new
// Commander in the oldest enrolling galaxy with room, or a new one, and answers its first view.

import { z } from 'zod';
import { CommanderIdSchema, GalaxyIdSchema } from '../galaxy/index.js';
import { CommanderViewBodySchema } from './view.js';

/** Why Begin Expedition refused (in the error's `details.reason`). */
export const ExpeditionRefusalSchema = z.enum([
  /** Sign in with Google or Discord, or verify the account's email (0052 85d). */
  'EMAIL_NOT_VERIFIED',
  /** The Terms changed: accept them again first. */
  'TERMS_OUTDATED',
  /** The account already has a Commander in the galaxy that's enrolling; wait for the next one. */
  'ALREADY_IN_ENROLLING_GALAXY',
]);
export type ExpeditionRefusal = z.infer<typeof ExpeditionRefusalSchema>;

export const BeginExpeditionResponseSchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  commanderId: CommanderIdSchema,
  /** The new Commander's first view. */
  view: CommanderViewBodySchema,
});
export type BeginExpeditionResponse = z.infer<typeof BeginExpeditionResponseSchema>;

/**
 * `GET /api/expeditions/requirements` (AR-0099): what still stands between the account and Begin
 * Expedition, so the screen can explain it before the player presses the button. Empty when
 * nothing does.
 */
export const ExpeditionRequirementsResponseSchema = z.strictObject({
  missing: z.array(ExpeditionRefusalSchema),
});
export type ExpeditionRequirementsResponse = z.infer<typeof ExpeditionRequirementsResponseSchema>;
