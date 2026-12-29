// Closing accounts (AR-0037, 0052 85h): a player deletes their own account, or an admin closes
// one. Either way personal data goes, sessions end, and the account's Commanders stay in their
// galaxies as ownerless Commanders. It's final.

import { z } from 'zod';

/** `POST /api/me/delete`: the password again, to prove it's the player. */
/**
 * `POST /api/me/delete`: the password again, or, without it, a fresh re-authentication with a
 * linked provider (AR-0402), which the API reads from its own cookie.
 */
export const DeleteAccountRequestSchema = z.strictObject({
  password: z.string().min(1).max(1024).optional(),
});
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequestSchema>;

/** Why an admin closed an account. */
export const CloseReasonSchema = z.enum(['underage', 'ban', 'other']);
export type CloseReason = z.infer<typeof CloseReasonSchema>;

/** `POST /api/admin/accounts/:accountId/close`. */
export const CloseAccountRequestSchema = z.strictObject({
  reason: CloseReasonSchema,
  /** For the record; never shown to the player. */
  note: z.string().trim().min(1).max(500).optional(),
});
export type CloseAccountRequest = z.infer<typeof CloseAccountRequestSchema>;

/** The answer to a deletion or closure. */
export const AccountClosedResponseSchema = z.strictObject({
  accountId: z.string(),
  status: z.enum(['deleted', 'closed']),
  /** Always true: nothing can bring the account back. */
  final: z.literal(true),
  /** How many Commanders were left ownerless in their galaxies. */
  ownerlessCommanders: z.number().int().nonnegative(),
});
export type AccountClosedResponse = z.infer<typeof AccountClosedResponseSchema>;
