// Access tokens without a database (AR-0025): signing, verification, expiry, tampering, wrong
// keys, key rotation and claim checks.

import { tuning } from '@astral-reach/sim';
import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { generateSigningJwk, publicJwkOf } from '../testing/keys.js';
import { signingKeys } from './keys.js';
import { ACCESS_TOKEN_AUDIENCE, ACCESS_TOKEN_ISSUER, createAccessTokens } from './tokens.js';

const ACCOUNT = `account-${'1'.repeat(32)}`;
const T0 = 1_767_225_600_000;
const LIFETIME = tuning.engine.accessTokenLifetime.value;

function setup(kid = 'key-a', previous: ReturnType<typeof generateSigningJwk>[] = []) {
  const jwk = generateSigningJwk(kid);
  let now = T0;
  const keys = signingKeys(jwk, previous.map(publicJwkOf));
  const tokens = createAccessTokens(keys, () => now);
  return { jwk, keys, tokens, setNow: (at: number) => (now = at) };
}

describe('access tokens', () => {
  it('lasts 15 minutes', () => {
    expect(LIFETIME).toBe(15 * 60_000);
  });

  it('issues a token that verifies, naming the account and roles', async () => {
    const { tokens } = setup();
    const { token, expiresAt } = await tokens.issue(ACCOUNT, ['player', 'admin']);
    expect(expiresAt).toBe(T0 + LIFETIME);
    const header = JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString());
    expect(header).toEqual({ alg: 'EdDSA', kid: 'key-a', typ: 'JWT' });
    expect(await tokens.verify(token)).toEqual({
      ok: true,
      claims: { accountId: ACCOUNT, roles: ['player', 'admin'], expiresAt },
    });
  });

  it('expires at the end of its lifetime', async () => {
    const { tokens, setNow } = setup();
    const { token, expiresAt } = await tokens.issue(ACCOUNT, ['player']);
    setNow(expiresAt - 1000);
    expect((await tokens.verify(token)).ok).toBe(true);
    setNow(expiresAt);
    expect(await tokens.verify(token)).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('refuses a tampered token', async () => {
    const { tokens } = setup();
    const { token } = await tokens.issue(ACCOUNT, ['player']);
    const [header, payload, signature] = token.split('.') as [string, string, string];
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, roles: ['admin'] })).toString(
      'base64url',
    );
    expect(await tokens.verify(`${header}.${forged}.${signature}`)).toEqual({
      ok: false,
      reason: 'INVALID',
    });
    expect((await tokens.verify(`${header}.${payload}.${signature.slice(0, -4)}AAAA`)).ok).toBe(
      false,
    );
  });

  it('refuses tokens signed by another key, even with the same key ID', async () => {
    const ours = setup('shared-kid');
    const theirs = setup('shared-kid');
    const { token } = await theirs.tokens.issue(ACCOUNT, ['player']);
    expect(await ours.tokens.verify(token)).toEqual({ ok: false, reason: 'INVALID' });

    const unknownKid = setup('other-kid');
    const other = await unknownKid.tokens.issue(ACCOUNT, ['player']);
    expect(await ours.tokens.verify(other.token)).toEqual({ ok: false, reason: 'INVALID' });
  });

  it('keeps previous keys verifying during a rotation', async () => {
    const before = setup('key-old');
    const { token } = await before.tokens.issue(ACCOUNT, ['player']);

    const rotated = setup('key-new', [before.jwk]);
    expect((await rotated.tokens.verify(token)).ok).toBe(true);
    // New tokens use the new key.
    const fresh = await rotated.tokens.issue(ACCOUNT, ['player']);
    expect(
      JSON.parse(Buffer.from(fresh.token.split('.')[0] ?? '', 'base64url').toString()).kid,
    ).toBe('key-new');

    const dropped = setup('key-new');
    expect((await dropped.tokens.verify(token)).ok).toBe(false);
  });

  it('refuses the wrong issuer, audience, algorithm or claims', async () => {
    const { keys, tokens } = setup();
    const sign = (claims: Record<string, unknown>, options: { iss?: string; aud?: string } = {}) =>
      new SignJWT(claims)
        .setProtectedHeader({ alg: 'EdDSA', kid: 'key-a' })
        .setSubject(String(claims.sub ?? ACCOUNT))
        .setIssuer(options.iss ?? ACCESS_TOKEN_ISSUER)
        .setAudience(options.aud ?? ACCESS_TOKEN_AUDIENCE)
        .setIssuedAt(Math.floor(T0 / 1000))
        .setExpirationTime(Math.floor((T0 + LIFETIME) / 1000))
        .sign(keys.privateKey);

    expect((await tokens.verify(await sign({ roles: ['player'] }))).ok).toBe(true);
    for (const token of [
      await sign({ roles: ['player'] }, { iss: 'someone-else' }),
      await sign({ roles: ['player'] }, { aud: 'another-app' }),
      await sign({}),
      await sign({ roles: ['emperor'] }),
      await sign({ roles: ['player'], sub: 'google-oauth2|123' }),
    ]) {
      expect(await tokens.verify(token)).toEqual({ ok: false, reason: 'INVALID' });
    }

    const unsigned = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(
      JSON.stringify({ sub: ACCOUNT, roles: ['player'] }),
    ).toString('base64url')}.`;
    for (const token of [unsigned, 'not.a.token', '', 'abc']) {
      expect(await tokens.verify(token)).toEqual({ ok: false, reason: 'INVALID' });
    }
  });
});
