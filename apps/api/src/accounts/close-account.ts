// Ending an account (AR-0037, 0052 85h, decision 0112), shared by a player deleting their own
// account and an admin closing one:
//
// 1. Each of the account's Commanders is marked ownerless in its galaxy, through the system
//    actions channel and the usual galaxy write path. They stay in their galaxies with everything
//    they changed; E09 makes them dormant and subject to neglect decay.
// 2. The account keeps only its ID record: display name, email, sign-in identities, settings and
//    extra roles are removed, the status becomes `deleted` or `closed`, and how it ended is
//    recorded. Its email and identities are free for a new account.
// 3. Every session ends (refresh tokens revoked; access tokens stop at the next request, since the
//    account isn't active) and unused email links are retired.
//
// Commanders go first and marking is idempotent, so a request that fails halfway can simply be
// run again; the account changes last.

import { applyAction, SYSTEM_ACTIONS } from '@astral-reach/sim';
import { writeGalaxy, type GalaxyWriteDeps } from '../game/galaxy-write.js';
import { ApiError } from '../http/errors.js';
import type { Logger } from '../logging/logger.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';
import type { EmailTokenStore } from '../stores/email-tokens.js';
import type { RefreshTokenStore } from '../stores/refresh-tokens.js';

export interface CloseAccountDeps extends GalaxyWriteDeps {
  readonly accounts: AccountStore;
  readonly refreshTokens: RefreshTokenStore;
  readonly emailTokens: EmailTokenStore;
}

export type Closure = NonNullable<PlayerAccount['closure']>;

/** Ends an active account. Returns the closed account and how many Commanders became ownerless. */
export async function closeAccount(
  deps: CloseAccountDeps,
  logger: Logger,
  accountId: string,
  closure: Omit<Closure, 'at'>,
): Promise<{ readonly account: PlayerAccount; readonly ownerlessCommanders: number }> {
  const start = await deps.accounts.findById(accountId);
  if (start === null) throw new ApiError('NOT_FOUND', 'No account with that ID.');
  if (start.status !== 'active') {
    throw new ApiError('NOT_ALLOWED', 'That account is already closed.', {
      reason: 'ALREADY_CLOSED',
    });
  }

  let ownerless = 0;
  for (const { galaxyId, commanderId } of start.commanders) {
    let written;
    try {
      written = await writeGalaxy(deps, galaxyId, null, (state, now) =>
        applyAction(
          SYSTEM_ACTIONS,
          state,
          { type: 'mark-commander-ownerless', commanderId },
          { now },
        ),
      );
    } catch (error) {
      // A galaxy that no longer exists has nothing to mark.
      if (error instanceof ApiError && error.code === 'NOT_FOUND') {
        logger.warn('close-account-galaxy-missing', { accountId, galaxyId });
        continue;
      }
      throw error;
    }
    if (!written.ok) {
      if (written.rejection.code === 'NOT_FOUND') {
        logger.warn('close-account-commander-missing', { accountId, galaxyId, commanderId });
        continue;
      }
      throw new ApiError('INTERNAL', written.rejection.message);
    }
    ownerless += 1;
  }

  const status = closure.reason === 'deleted-by-player' ? 'deleted' : 'closed';
  const now = deps.serverNow();
  for (;;) {
    const account = await deps.accounts.findById(accountId);
    if (account === null) throw new ApiError('NOT_FOUND', 'No account with that ID.');
    // Another request closed it meanwhile: that closure stands.
    if (account.status !== 'active') {
      throw new ApiError('NOT_ALLOWED', 'That account is already closed.', {
        reason: 'ALREADY_CLOSED',
      });
    }
    const ended: PlayerAccount = {
      ...account,
      displayName: null,
      email: null,
      emailVerified: false,
      identities: {},
      roles: ['player'],
      settings: {},
      status,
      closure: { ...closure, at: now },
    };
    const saved = await deps.accounts.update(ended, account.version);
    if (saved.ok) {
      await deps.refreshTokens.revokeAccount(
        accountId,
        status === 'deleted' ? 'account-deleted' : 'account-closed',
        now,
      );
      await deps.emailTokens.retireAll('verify-email', accountId, now);
      await deps.emailTokens.retireAll('password-reset', accountId, now);
      logger.info('account-closed', {
        accountId,
        status,
        reason: closure.reason,
        by: closure.by,
        ownerlessCommanders: ownerless,
      });
      return { account: saved.account, ownerlessCommanders: ownerless };
    }
    if (saved.error.code !== 'CONFLICT') throw new ApiError('INTERNAL', saved.error.code);
  }
}
