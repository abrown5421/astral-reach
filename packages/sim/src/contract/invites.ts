// Invite codes (AR-0095; 0009, 0096 Y6): a Commander in an enrolling galaxy shares a code, and a
// friend joins the same galaxy with it through `POST /api/expeditions/join`.

import { z } from 'zod';
import { GalaxyIdSchema, GalaxyStatusSchema } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';

/** A code as players see and type it: `XXXXX-XXXXX` (case, spaces and hyphens don't matter). */
export const InviteCodeTextSchema = z.string().trim().min(1).max(40);

/** One of your codes. */
export const InviteViewSchema = z.strictObject({
  code: z.string().regex(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/),
  createdAt: RealTimestampSchema,
});
export type InviteView = z.infer<typeof InviteViewSchema>;

/** `POST /api/galaxies/:galaxyId/invites`: the new code. */
export const CreateInviteResponseSchema = z.strictObject({ invite: InviteViewSchema });
export type CreateInviteResponse = z.infer<typeof CreateInviteResponseSchema>;

/**
 * `GET /api/galaxies/:galaxyId/invites`: your codes that aren't revoked, and whether the galaxy
 * still enrolls (codes stop working once it's closed). `cap` is how many you can hold at a time.
 */
export const InviteListResponseSchema = z.strictObject({
  status: GalaxyStatusSchema,
  cap: z.number().int().min(1),
  invites: z.array(InviteViewSchema),
});
export type InviteListResponse = z.infer<typeof InviteListResponseSchema>;

/** `POST /api/expeditions/join`. */
export const JoinByCodeRequestSchema = z.strictObject({ code: InviteCodeTextSchema });
export type JoinByCodeRequest = z.infer<typeof JoinByCodeRequestSchema>;

/** Why an invite request was refused (in the error's `details.reason`). */
export const InviteRefusalSchema = z.enum([
  /** No such code, or it was revoked: the same answer either way. */
  'INVITE_INVALID',
  /** You already hold as many codes as you can (Q117); revoke one first. */
  'INVITE_CAP',
  /** The galaxy is closed (or full): codes for it no longer work. */
  'GALAXY_CLOSED',
  /** You already have a Commander in that galaxy. */
  'ALREADY_IN_GALAXY',
]);
export type InviteRefusal = z.infer<typeof InviteRefusalSchema>;

/**
 * `POST /api/expeditions/join/preview` (AR-0099): the galaxy a code leads to, so the player can
 * confirm before joining. Shown only to the person holding the code; never the seed.
 */
export const InvitePreviewResponseSchema = z.strictObject({
  galaxy: z.strictObject({
    galaxyId: GalaxyIdSchema,
    name: z.string().min(1),
    status: GalaxyStatusSchema,
    commanderCount: z.number().int().nonnegative(),
    /** The most Commanders a galaxy holds (0007). */
    capacity: z.number().int().min(1),
    /** Whether the account already has a Commander there. */
    alreadyIn: z.boolean(),
  }),
});
export type InvitePreviewResponse = z.infer<typeof InvitePreviewResponseSchema>;
