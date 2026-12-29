// Invite codes (AR-0095; 0009, 0096 Y6): a Commander in an enrolling galaxy shares a code so a
// friend joins the same galaxy. A code works for anyone until the galaxy closes or its creator
// revokes it; each Commander holds a few at a time (Q117). Codes aren't game state: they change
// nothing in the galaxy, so they live in their own collection, and only their creator lists them.
//
// A code is 10 characters from an alphabet without look-alikes (no 0/O, 1/I/L, U), shown as
// `XXXXX-XXXXX`, drawn from Node's secure random source: about 8 × 10^14 codes, against guessing
// that's rate limited.

import { randomInt } from 'node:crypto';
import { CommanderIdSchema, GalaxyIdSchema, RealTimestampSchema } from '@astral-reach/sim';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

/** The characters codes use: readable, with nothing that looks like another. */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const CODE_LENGTH = 10;

/** A stored code: 10 alphabet characters, no separator. */
export const InviteCodeSchema = z
  .string()
  .regex(new RegExp(`^[${INVITE_ALPHABET}]{${CODE_LENGTH}}$`), 'Not an invite code.');

export const InviteSchema = z.strictObject({
  schemaVersion: z.literal(1),
  code: InviteCodeSchema,
  galaxyId: GalaxyIdSchema,
  /** The Commander who created it. */
  commanderId: CommanderIdSchema,
  createdAt: RealTimestampSchema,
  /** Set when its creator revokes it; it never works again. */
  revokedAt: RealTimestampSchema.nullable(),
});
export type Invite = z.infer<typeof InviteSchema>;

export const INVITES = defineCollection({
  name: 'invites',
  schema: InviteSchema,
  indexes: [
    { name: 'code_unique', key: { code: 1 }, unique: true },
    { name: 'galaxy_commander', key: { galaxyId: 1, commanderId: 1 } },
  ],
});

/** A new random code. */
export function newInviteCode(random: (max: number) => number = randomInt): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += INVITE_ALPHABET[random(INVITE_ALPHABET.length)];
  return code;
}

/** A code as players see it: `XXXXX-XXXXX`. */
export function displayInviteCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/**
 * A code as typed, normalized: case, spaces and hyphens don't matter. Null if it can't be a code,
 * so a malformed guess is answered like an unknown one.
 */
export function normalizeInviteCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, '');
  return InviteCodeSchema.safeParse(code).success ? code : null;
}

export interface InviteStore {
  /** Stores a new code for the Commander; draws again on the (astronomically rare) clash. */
  create(galaxyId: string, commanderId: string, now: number): Promise<Invite>;
  /** The Commander's codes that aren't revoked, oldest first. */
  activeFor(galaxyId: string, commanderId: string): Promise<Invite[]>;
  /** A code that isn't revoked, or null. */
  findActive(code: string): Promise<Invite | null>;
  /** Revokes one of the Commander's own codes; false if it has no such active code. */
  revoke(galaxyId: string, commanderId: string, code: string, now: number): Promise<boolean>;
}

const DUPLICATE_KEY = 11000;

export function createInviteStore(
  invites: TypedCollection<Invite>,
  random: (max: number) => number = randomInt,
): InviteStore {
  return {
    async create(galaxyId, commanderId, now) {
      for (let attempt = 1; attempt <= 5; attempt++) {
        const invite: Invite = {
          schemaVersion: 1,
          code: newInviteCode(random),
          galaxyId,
          commanderId,
          createdAt: now,
          revokedAt: null,
        };
        try {
          await invites.insertOne(invite);
          return invite;
        } catch (error) {
          if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) throw error;
        }
      }
      throw new Error('Could not draw an unused invite code.');
    },
    activeFor: (galaxyId, commanderId) =>
      invites.find({ galaxyId, commanderId, revokedAt: null }, { sort: { createdAt: 1, code: 1 } }),
    findActive: (code) => invites.findOne({ code, revokedAt: null }),
    async revoke(galaxyId, commanderId, code, now) {
      const revoked = await invites.setOne(
        { galaxyId, commanderId, code, revokedAt: null },
        { revokedAt: now },
      );
      return revoked !== null;
    },
  };
}
