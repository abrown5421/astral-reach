// Who is calling (AR-0025): every request to a protected route carries an access token
// (`Authorization: Bearer …`), verified on every request, and the account it names must still be
// active (one lookup per request; a closed or deleted account is refused even with a valid
// token). The caller is kept on `res.locals` for that request only (architecture rule 4).
//
// In local and test builds, the AR-0020 dev header (`X-Dev-Commander`) may stand in for a token,
// for tests and scenarios. Staging and production refuse it outright, even next to a token.

import { DEV_COMMANDER_HEADER, DevCommanderIdSchema } from '@astral-reach/sim';
import type { Request, RequestHandler, Response } from 'express';
import { devToolsEnabled } from '../game/rules.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AppEnv } from '../settings.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';
import type { AccessTokens } from './tokens.js';

/** The caller of a request: a signed-in account, or (local and test only) a dev Commander. */
export type Caller =
  | { readonly kind: 'account'; readonly account: PlayerAccount }
  | { readonly kind: 'dev'; readonly commanderId: string };

const CALLER = Symbol('caller');

/** The current request's caller. Set by `authenticate`, which must run first. */
export function callerOf(res: Response): Caller {
  const caller = (res.locals as Record<symbol, Caller | undefined>)[CALLER];
  if (caller === undefined) throw new Error('No caller: authenticate must run first.');
  return caller;
}

export interface AuthenticateDeps {
  readonly appEnv: AppEnv;
  readonly tokens: AccessTokens;
  readonly accounts: AccountStore;
}

/** The token from `Authorization: Bearer <token>`, or undefined when there's no such header. */
function bearerToken(req: Request): string | undefined {
  const header = req.get('authorization');
  if (header === undefined) return undefined;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!match?.[1]) {
    throw new ApiError('UNAUTHENTICATED', 'Send the access token as "Authorization: Bearer …".');
  }
  return match[1];
}

export function authenticate(deps: AuthenticateDeps): RequestHandler {
  const { appEnv, tokens, accounts } = deps;
  const devAllowed = devToolsEnabled(appEnv);

  return async (req, res, next) => {
    const devHeader = req.get(DEV_COMMANDER_HEADER);
    if (devHeader !== undefined && !devAllowed) {
      throw new ApiError(
        'NOT_ALLOWED',
        `${DEV_COMMANDER_HEADER} is refused outside local and test.`,
      );
    }

    let caller: Caller;
    const token = bearerToken(req);
    if (token !== undefined) {
      const verified = await tokens.verify(token);
      if (!verified.ok) {
        throw new ApiError(
          'UNAUTHENTICATED',
          verified.reason === 'EXPIRED'
            ? 'Your session has expired. Sign in again.'
            : 'The access token is not valid.',
          { reason: verified.reason },
        );
      }
      const account = await accounts.findById(verified.claims.accountId);
      if (account === null || account.status !== 'active') {
        throw new ApiError('UNAUTHENTICATED', 'This account can no longer sign in.', {
          reason: 'ACCOUNT_INACTIVE',
        });
      }
      caller = { kind: 'account', account };
    } else if (devHeader !== undefined) {
      const parsed = DevCommanderIdSchema.safeParse(devHeader);
      if (!parsed.success) {
        throw validationError(parsed.error, `${DEV_COMMANDER_HEADER} is invalid.`);
      }
      caller = { kind: 'dev', commanderId: parsed.data };
    } else {
      throw new ApiError(
        'UNAUTHENTICATED',
        devAllowed
          ? `Sign in to play (or, in local and test, name a Commander in ${DEV_COMMANDER_HEADER}).`
          : 'Sign in to play.',
      );
    }

    (res.locals as Record<symbol, Caller>)[CALLER] = caller;
    next();
  };
}
