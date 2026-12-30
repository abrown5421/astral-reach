// Player Accounts (AR-0024, 0052, 0053): the real person behind one or more Commanders. Every auth
// feature stores its data here. The shared parts (IDs, roles, status, settings, Commander links)
// come from the sim's contract; sign-in secrets live only in this stored form.
//
// - The account ID is the game's own (`account-<32 hex>`). Provider IDs (Google subject, Discord
//   user ID) appear only under `identities`, and no game data is keyed on them (0052).
// - Email is optional, stored trimmed and lowercased, and unique when present. Sign-in identities
//   are unique across accounts. A deleted or closed account clears them, freeing them (AR-0037).
// - Each Commander linked once: a schema rule, kept under concurrency by the version check. One
//   playing Commander per galaxy (0052, 0082 56f) is the galaxy's rule, checked when it's placed.
// - Updates use optimistic concurrency (`version`), like galaxies: nothing is held in memory
//   between requests (architecture rule 4).

import { randomUUID } from 'node:crypto';
import {
  AccountCommandersSchema,
  AccountIdSchema,
  AccountRoleSchema,
  AccountSettingsSchema,
  AccountStatusSchema,
  InsigniaSchema,
  InsigniaUnlocksSchema,
  RealTimestampSchema,
  type AccountCommander,
} from '@astral-reach/sim';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

/** Trims and lowercases an email, the form it's stored and looked up in. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** A new, random account ID. */
export function newAccountId(): string {
  return `account-${randomUUID().replaceAll('-', '')}`;
}

const EmailSchema = z
  .email()
  .max(254)
  .refine((email) => email === normalizeEmail(email), 'Emails are stored trimmed and lowercased.');

/**
 * How the account signs in: at most one of each. Provider IDs are stored here and nowhere else.
 * The password hash's format (scrypt with its salt and parameters) is AR-0028's.
 */
export const SignInIdentitiesSchema = z.strictObject({
  password: z.strictObject({ hash: z.string().min(1), changedAt: RealTimestampSchema }).optional(),
  google: z.strictObject({ subject: z.string().min(1), addedAt: RealTimestampSchema }).optional(),
  discord: z.strictObject({ userId: z.string().min(1), addedAt: RealTimestampSchema }).optional(),
});
export type SignInIdentities = z.infer<typeof SignInIdentitiesSchema>;

export const PlayerAccountSchema = z.strictObject({
  schemaVersion: z.literal(1),
  accountId: AccountIdSchema,
  /** Incremented by every update; saves check it (optimistic concurrency). */
  version: z.number().int().min(0),
  /** Shown to others; filtered when set (AR-0034, AR-0035). Null once deleted. */
  displayName: z.string().trim().min(1).max(100).nullable(),
  email: EmailSchema.nullable(),
  emailVerified: z.boolean(),
  identities: SignInIdentitiesSchema,
  /** Only the result of the age gate and when (0053); never the date of birth. */
  ageCheck: z.strictObject({ result: z.literal('adult'), checkedAt: RealTimestampSchema }),
  /** The Terms version last accepted, and when (AR-0027). */
  terms: z.strictObject({ version: z.string().min(1), acceptedAt: RealTimestampSchema }),
  roles: z
    .array(AccountRoleSchema)
    .min(1)
    .refine((roles) => new Set(roles).size === roles.length, 'Roles are listed once each.'),
  settings: AccountSettingsSchema,
  /**
   * The player's Insignia (AR-0385, 0120); absent means the initials form. Optional, so every
   * stored account stays valid. Read through `normalizeInsignia` before it's shown.
   */
  insignia: InsigniaSchema.optional(),
  /** Earned Insignia part keys (AR-0388), kept for good. Optional; absent means none. */
  insigniaUnlocks: InsigniaUnlocksSchema.optional(),
  status: AccountStatusSchema,
  commanders: AccountCommandersSchema,
  createdAt: RealTimestampSchema,
  /**
   * A dev account (AR-0043): made by the dev tools for a scenario or dev galaxy Commander, with no
   * password or provider. Only the dev routes sign it in (AR-0044); it never exists outside local
   * and test databases. Optional, so every stored account stays valid.
   */
  dev: z.literal(true).optional(),
  /**
   * How the account ended (AR-0037), once its status is `deleted` or `closed`: by the player, or
   * by an admin (`by`) with a reason. Added as an optional field, so every stored account stays
   * valid; the schema is strict, so older code refuses an account with it rather than dropping it.
   */
  closure: z
    .strictObject({
      reason: z.enum(['deleted-by-player', 'underage', 'ban', 'other']),
      at: RealTimestampSchema,
      /** The admin who closed it; null when the player deleted it. */
      by: AccountIdSchema.nullable(),
      note: z.string().max(500).optional(),
    })
    .optional(),
});
export type PlayerAccount = z.infer<typeof PlayerAccountSchema>;

const present = { $exists: true } as const;

export const ACCOUNTS = defineCollection({
  name: 'accounts',
  schema: PlayerAccountSchema,
  indexes: [
    { name: 'accountId_unique', key: { accountId: 1 }, unique: true },
    {
      name: 'email_unique',
      key: { email: 1 },
      unique: true,
      partialFilterExpression: { email: { $type: 'string' } },
    },
    {
      name: 'google_unique',
      key: { 'identities.google.subject': 1 },
      unique: true,
      partialFilterExpression: { 'identities.google.subject': present },
    },
    {
      name: 'discord_unique',
      key: { 'identities.discord.userId': 1 },
      unique: true,
      partialFilterExpression: { 'identities.discord.userId': present },
    },
    // Finding a Commander's owner, e.g. for their display name in text (AR-0066).
    {
      name: 'commander_lookup',
      key: { 'commanders.galaxyId': 1, 'commanders.commanderId': 1 },
    },
  ],
});

/** Which unique value another account already has. */
export type TakenField = 'accountId' | 'email' | 'google' | 'discord';

export type AccountStoreError =
  | { readonly code: 'NOT_FOUND'; readonly accountId: string }
  | { readonly code: 'ALREADY_EXISTS'; readonly field: TakenField }
  | { readonly code: 'CONFLICT'; readonly accountId: string; readonly expectedVersion: number }
  | { readonly code: 'ALREADY_LINKED'; readonly accountId: string; readonly commanderId: string };

export type AccountResult =
  | { readonly ok: true; readonly account: PlayerAccount }
  | { readonly ok: false; readonly error: AccountStoreError };

export interface AccountStore {
  /** Stores a new account (version 0). Refused if its ID, email or an identity is taken. */
  create(account: PlayerAccount): Promise<AccountResult>;
  findById(accountId: string): Promise<PlayerAccount | null>;
  /** Looks up by email in any case or spacing. */
  findByEmail(email: string): Promise<PlayerAccount | null>;
  findByIdentity(provider: 'google' | 'discord', id: string): Promise<PlayerAccount | null>;
  /** The account that owns a Commander, or null (an ownerless or dev-header Commander). */
  findByCommander(galaxyId: string, commanderId: string): Promise<PlayerAccount | null>;
  /**
   * Saves `account` if the stored version still equals `expectedVersion`, and increments it.
   * Otherwise CONFLICT (reload and retry) or NOT_FOUND; ALREADY_EXISTS if a new email or
   * identity is taken.
   */
  update(account: PlayerAccount, expectedVersion: number): Promise<AccountResult>;
  /**
   * Links a Commander to the account. ALREADY_LINKED if that Commander is linked already;
   * CONFLICT if the account changed meanwhile (retry). Whether the account may have another
   * Commander in a galaxy is the galaxy's rule (0052, 0082 56f), checked when it's placed.
   */
  addCommander(accountId: string, commander: AccountCommander): Promise<AccountResult>;
}

const TAKEN_BY_INDEX: Readonly<Record<string, TakenField>> = {
  accountId: 'accountId',
  email: 'email',
  'identities.google.subject': 'google',
  'identities.discord.userId': 'discord',
};

/** The field a duplicate-key error is about, or undefined for any other error. */
function takenField(error: unknown): TakenField | undefined {
  if (!(error instanceof MongoServerError) || error.code !== 11000) return undefined;
  const pattern = (error as MongoServerError & { keyPattern?: Record<string, unknown> }).keyPattern;
  const key = pattern === undefined ? undefined : Object.keys(pattern)[0];
  return key === undefined ? undefined : TAKEN_BY_INDEX[key];
}

export function createAccountStore(collection: TypedCollection<PlayerAccount>): AccountStore {
  const findById = (accountId: string) => collection.findOne({ accountId });

  /** Runs a write, turning a duplicate-key error into ALREADY_EXISTS. */
  async function guarded(write: () => Promise<AccountResult>): Promise<AccountResult> {
    try {
      return await write();
    } catch (error) {
      const field = takenField(error);
      if (field === undefined) throw error;
      return { ok: false, error: { code: 'ALREADY_EXISTS', field } };
    }
  }

  const update: AccountStore['update'] = (account, expectedVersion) =>
    guarded(async () => {
      const saved: PlayerAccount = { ...account, version: expectedVersion + 1 };
      const { matched } = await collection.replaceOne(
        { accountId: account.accountId, version: expectedVersion },
        saved,
      );
      if (matched) return { ok: true, account: saved };
      const exists = (await findById(account.accountId)) !== null;
      return {
        ok: false,
        error: exists
          ? { code: 'CONFLICT', accountId: account.accountId, expectedVersion }
          : { code: 'NOT_FOUND', accountId: account.accountId },
      };
    });

  return {
    create: (account) =>
      guarded(async () => {
        const created: PlayerAccount = { ...account, version: 0 };
        await collection.insertOne(created);
        return { ok: true, account: created };
      }),
    findById,
    findByEmail: (email) => collection.findOne({ email: normalizeEmail(email) }),
    findByIdentity: (provider, id) =>
      collection.findOne(
        provider === 'google'
          ? { 'identities.google.subject': id }
          : { 'identities.discord.userId': id },
      ),
    findByCommander: (galaxyId, commanderId) =>
      collection.findOne({ commanders: { $elemMatch: { galaxyId, commanderId } } }),
    update,
    async addCommander(accountId, commander) {
      const account = await findById(accountId);
      if (account === null) return { ok: false, error: { code: 'NOT_FOUND', accountId } };
      if (
        account.commanders.some(
          (c) => c.galaxyId === commander.galaxyId && c.commanderId === commander.commanderId,
        )
      ) {
        return {
          ok: false,
          error: { code: 'ALREADY_LINKED', accountId, commanderId: commander.commanderId },
        };
      }
      return update(
        { ...account, commanders: [...account.commanders, commander] },
        account.version,
      );
    },
  };
}
