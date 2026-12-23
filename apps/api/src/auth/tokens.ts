// Access tokens (AR-0025, 0053): short-lived JWTs the API signs with its Ed25519 key and verifies
// on every request. A token names the account (`sub`), its roles and its expiry; the header's
// `kid` names the key, so a rotation can keep earlier keys verifying. Nothing is kept in memory
// between requests (architecture rule 4): the token and the account record are the whole state.
//
// Times come from the server clock (`serverNow`), so the dev clock moves token expiry too.

import { AccountIdSchema, AccountRoleSchema, tuning, type AccountRole } from '@astral-reach/sim';
import { errors, jwtVerify, SignJWT, type JWTHeaderParameters } from 'jose';
import { z } from 'zod';
import type { ServerNow } from '../clock.js';
import type { SigningKeys } from './keys.js';

export const ACCESS_TOKEN_ISSUER = 'astral-reach-api';
export const ACCESS_TOKEN_AUDIENCE = 'astral-reach';
const ALGORITHM = 'EdDSA';

const ClaimsSchema = z.object({
  sub: AccountIdSchema,
  roles: z.array(AccountRoleSchema).min(1),
  exp: z.number().int(),
});

export interface AccessTokenClaims {
  readonly accountId: string;
  readonly roles: readonly AccountRole[];
  /** Epoch ms. */
  readonly expiresAt: number;
}

export type TokenFailure = 'EXPIRED' | 'INVALID';

export type VerifyResult =
  | { readonly ok: true; readonly claims: AccessTokenClaims }
  | { readonly ok: false; readonly reason: TokenFailure };

export interface AccessTokens {
  /** Signs a token for the account, valid for `tuning.engine.accessTokenLifetime`. */
  issue(
    accountId: string,
    roles: readonly AccountRole[],
  ): Promise<{ token: string; expiresAt: number }>;
  /** Checks signature, key, issuer, audience, expiry and claims. Never throws for a bad token. */
  verify(token: string): Promise<VerifyResult>;
}

export function createAccessTokens(keys: SigningKeys, serverNow: ServerNow): AccessTokens {
  const lifetime = tuning.engine.accessTokenLifetime.value;

  return {
    async issue(accountId, roles) {
      const now = serverNow();
      // JWT times are whole seconds; round the expiry down so the token never outlives its lifetime.
      const exp = Math.floor((now + lifetime) / 1000);
      const token = await new SignJWT({ roles: [...roles] })
        .setProtectedHeader({ alg: ALGORITHM, kid: keys.signingKeyId, typ: 'JWT' })
        .setSubject(accountId)
        .setIssuer(ACCESS_TOKEN_ISSUER)
        .setAudience(ACCESS_TOKEN_AUDIENCE)
        .setIssuedAt(Math.floor(now / 1000))
        .setExpirationTime(exp)
        .sign(keys.privateKey);
      return { token, expiresAt: exp * 1000 };
    },

    async verify(token) {
      try {
        const { payload } = await jwtVerify(
          token,
          (header: JWTHeaderParameters) => {
            const key = header.kid === undefined ? undefined : keys.publicKeys.get(header.kid);
            if (key === undefined) throw new errors.JWKSNoMatchingKey();
            return key;
          },
          {
            algorithms: [ALGORITHM],
            issuer: ACCESS_TOKEN_ISSUER,
            audience: ACCESS_TOKEN_AUDIENCE,
            requiredClaims: ['sub', 'exp', 'iat'],
            currentDate: new Date(serverNow()),
            clockTolerance: 0,
          },
        );
        const claims = ClaimsSchema.safeParse(payload);
        if (!claims.success) return { ok: false, reason: 'INVALID' };
        return {
          ok: true,
          claims: {
            accountId: claims.data.sub,
            roles: claims.data.roles,
            expiresAt: claims.data.exp * 1000,
          },
        };
      } catch (error) {
        return { ok: false, reason: error instanceof errors.JWTExpired ? 'EXPIRED' : 'INVALID' };
      }
    },
  };
}
