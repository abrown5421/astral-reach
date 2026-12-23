// Passwords (AR-0028, 0109): hashed with Node's built-in scrypt, a random salt per password, and the
// parameters stored in the hash, so they can be raised later (a sign-in rehashes outdated hashes).
// Passwords are normalized (NFKC) before hashing and compared in constant time. Never logged or
// returned.
//
// Stored format: `scrypt$<N>$<r>$<p>$<salt, base64url>$<hash, base64url>`.

import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto';
import { COMMON_PASSWORDS } from './common-passwords.js';

export interface ScryptParams {
  /** CPU and memory cost, a power of two. */
  readonly N: number;
  /** Block size. */
  readonly r: number;
  /** Parallelization. */
  readonly p: number;
}

/**
 * The parameters for new hashes: 32 MiB and roughly 50–100 ms per hash, which a small Render
 * instance can afford during a burst of sign-ins. Raise them here; old hashes are upgraded at the
 * next sign-in.
 */
export const CURRENT_PARAMS: ScryptParams = Object.freeze({ N: 2 ** 15, r: 8, p: 1 });
const SALT_BYTES = 16;
const KEY_BYTES = 32;

function scrypt(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: params.N,
    r: params.r,
    p: params.p,
    // Node's default (32 MiB) is exactly what N=2^15, r=8 needs; leave room above it.
    maxmem: 128 * params.N * params.r * 2,
  };
  return new Promise((resolve, reject) => {
    scryptCallback(password.normalize('NFKC'), salt, KEY_BYTES, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** A new hash of `password`, with a fresh salt and the current parameters. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await scrypt(password, salt, CURRENT_PARAMS);
  const { N, r, p } = CURRENT_PARAMS;
  return ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

interface ParsedHash {
  readonly params: ScryptParams;
  readonly salt: Buffer;
  readonly key: Buffer;
}

const HASH_FORMAT = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/;

function parseHash(stored: string): ParsedHash | undefined {
  const match = HASH_FORMAT.exec(stored);
  if (match === null) return undefined;
  const [, N, r, p, salt, key] = match;
  const params = { N: Number(N), r: Number(r), p: Number(p) };
  const powerOfTwo = params.N > 1 && (params.N & (params.N - 1)) === 0;
  if (!powerOfTwo || params.r < 1 || params.p < 1) return undefined;
  return {
    params,
    salt: Buffer.from(salt ?? '', 'base64url'),
    key: Buffer.from(key ?? '', 'base64url'),
  };
}

/** Whether `password` matches `stored`. Always does the full hash and a constant-time compare. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (parsed === undefined) return false;
  const key = await scrypt(password, parsed.salt, parsed.params);
  return key.length === parsed.key.length && timingSafeEqual(key, parsed.key);
}

/** Whether a stored hash uses parameters other than the current ones. */
export function needsRehash(stored: string): boolean {
  const parsed = parseHash(stored);
  if (parsed === undefined) return true;
  const { N, r, p } = parsed.params;
  return N !== CURRENT_PARAMS.N || r !== CURRENT_PARAMS.r || p !== CURRENT_PARAMS.p;
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the same time as checking a real password, for sign-ins with no password to check
 * (unknown email, no password identity), so response times don't reveal which accounts exist.
 * The hash it checks against is a constant (made once per process), not auth state.
 */
export async function verifyNothing(password: string): Promise<false> {
  dummyHash ??= hashPassword(randomBytes(16).toString('base64url'));
  await verifyPassword(password, await dummyHash);
  return false;
}

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
const COMMON = new Set(COMMON_PASSWORDS);

/** What the password might be built from, to refuse passwords that contain it. */
export interface PasswordContext {
  readonly email?: string | undefined;
  readonly displayName?: string | null | undefined;
}

/**
 * Why a password is refused, as a message for the player, or undefined if it's acceptable.
 * 12 to 128 characters and no composition rules (0109); refused if common, one repeated character,
 * or built from the email's name or the display name.
 */
export function passwordProblem(
  password: string,
  context: PasswordContext = {},
): string | undefined {
  const normalized = password.normalize('NFKC');
  const length = [...normalized].length;
  if (length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  const lower = normalized.toLowerCase();
  if (COMMON.has(lower)) return 'That password is too common. Choose another.';
  if (new Set(lower).size === 1) return "Don't use one character repeated.";
  const emailName = context.email?.split('@')[0]?.toLowerCase() ?? '';
  if (emailName.length >= 4 && lower.includes(emailName)) {
    return "Don't build the password from your email address.";
  }
  const name = context.displayName?.trim().toLowerCase() ?? '';
  if (name.length >= 4 && lower.includes(name)) {
    return "Don't build the password from your display name.";
  }
  return undefined;
}
