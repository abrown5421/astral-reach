// The player's own profile (AR-0035, 0052): what GET /api/me shows and PATCH /api/me changes, and
// the display name rule every sign-up and rename shares. Pure, so the web app checks names before
// sending; the API always checks again.

import { z } from 'zod';
import { InsigniaSchema, InsigniaUnlocksSchema } from '../insignia/index.js';
import { blocklistMessage, checkBlocklist } from '../moderation/index.js';
import { tuning } from '../tuning/index.js';
import {
  AccountCommandersSchema,
  AccountIdSchema,
  AccountSettingsSchema,
  SignInMethodSchema,
} from './accounts.js';

/** Trims and collapses runs of whitespace to one space, the form names are stored in. */
export function normalizeDisplayName(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/gu, ' ');
}

/**
 * Why a display name is refused, as a message for the player, or undefined if it's fine: its
 * length (engine settings, counted in characters), control characters, or the blocklist (AR-0034).
 */
export function displayNameProblem(name: string): string | undefined {
  const normalized = normalizeDisplayName(name);
  const length = [...normalized].length;
  const min = tuning.engine.displayNameMinLength.value;
  const max = tuning.engine.displayNameMaxLength.value;
  if (length < min) return `Use at least ${min} characters.`;
  if (length > max) return `Use at most ${max} characters.`;
  if (/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/u.test(normalized)) return 'Use visible characters only.';
  const checked = checkBlocklist(normalized);
  if (!checked.allowed) return blocklistMessage(checked.category);
  return undefined;
}

/** A display name as sent: normalized, then checked by `displayNameProblem`. */
export const DisplayNameSchema = z
  .string()
  // A size cap before normalizing; the real limit is checked after.
  .max(400, `Use at most ${tuning.engine.displayNameMaxLength.value} characters.`)
  .transform(normalizeDisplayName)
  .superRefine((name, ctx) => {
    const problem = displayNameProblem(name);
    if (problem !== undefined) ctx.addIssue({ code: 'custom', message: problem });
  });

/** `GET /api/me` and the answer to `PATCH /api/me`: the signed-in player's own account. */
export const ProfileResponseSchema = z.strictObject({
  accountId: AccountIdSchema,
  displayName: z.string().nullable(),
  email: z.string().nullable(),
  emailVerified: z.boolean(),
  /** How the account can sign in: the method types only, never provider IDs. */
  signInMethods: z.array(SignInMethodSchema),
  settings: AccountSettingsSchema,
  commanders: AccountCommandersSchema,
  /** The player's Insignia (AR-0385, 0120), normalized; null means the initials form. */
  insignia: InsigniaSchema.nullable(),
  /** Earned Insignia part keys the account owns (AR-0388). */
  insigniaUnlocks: InsigniaUnlocksSchema,
  /** Whether a newer Terms version needs accepting (AR-0027). */
  mustAcceptTerms: z.boolean(),
});
export type ProfileResponse = z.infer<typeof ProfileResponseSchema>;

/** `PATCH /api/me`: any of the display name and settings. */
export const ProfileUpdateSchema = z
  .strictObject({
    displayName: DisplayNameSchema.optional(),
    settings: AccountSettingsSchema.optional(),
  })
  .refine((update) => update.displayName !== undefined || update.settings !== undefined, {
    message: 'Send a displayName or settings to change.',
  });
export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;
