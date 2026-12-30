// Player Accounts as the API and the web client share them (AR-0024, 0052, 0053). A Player Account
// is the real person; a Commander is their role in one galaxy, and an account holds at most one
// Commander per galaxy. The stored account (with sign-in secrets) is defined by the API; these are
// the parts the web client also sees, such as the profile (AR-0035).

import { z } from 'zod';
import { CommanderIdSchema, GalaxyIdSchema } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';

/** The game's own account ID (`account-` and 32 hex digits). Never a sign-in provider's ID. */
export const AccountIdSchema = z.string().regex(/^account-[0-9a-f]{32}$/, 'Not an account ID.');
export type AccountId = z.infer<typeof AccountIdSchema>;

/** Roles (AR-0036): every account is a `player`; `admin` is granted by a script. */
export const AccountRoleSchema = z.enum(['player', 'admin']);
export type AccountRole = z.infer<typeof AccountRoleSchema>;

/** `closed` by an admin (a ban or a confirmed underage report), `deleted` by its owner (AR-0037). */
export const AccountStatusSchema = z.enum(['active', 'closed', 'deleted']);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

/** The ways to sign in (0052): email and password, Google, Discord. */
export const SignInMethodSchema = z.enum(['password', 'google', 'discord']);
export type SignInMethod = z.infer<typeof SignInMethodSchema>;

/** Account settings. Empty for now; AR-0035 and later epics (e.g. the Comms Setting, E25) add fields. */
export const AccountSettingsSchema = z.strictObject({});
export type AccountSettings = z.infer<typeof AccountSettingsSchema>;

/** One of the account's Commanders: which galaxy, which Commander there, and since when. */
export const AccountCommanderSchema = z.strictObject({
  galaxyId: GalaxyIdSchema,
  commanderId: CommanderIdSchema,
  joinedAt: RealTimestampSchema,
});
export type AccountCommander = z.infer<typeof AccountCommanderSchema>;

/**
 * An account's Commanders, oldest joined first: one per galaxy (0052), except that a player whose
 * game there is over may rejoin the galaxy while it still enrolls (0082 56f). The galaxy refuses a
 * second Commander while the first still plays, so the newest link to a galaxy is the one playing.
 */
export const AccountCommandersSchema = z
  .array(AccountCommanderSchema)
  .refine(
    (commanders) =>
      new Set(commanders.map((c) => `${c.galaxyId}/${c.commanderId}`)).size === commanders.length,
    'An account links each Commander once.',
  );
