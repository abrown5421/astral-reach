// Stand-ins for app dependencies in tests that don't exercise them.

import type { InviteStore } from '../stores/invites.js';
import type { GalaxyState } from '@astral-reach/sim';
import type { AccountStore } from '../stores/accounts.js';
import type { Mailer } from '../email/mailer.js';
import type { EmailTokenStore } from '../stores/email-tokens.js';
import type { RefreshTokenStore } from '../stores/refresh-tokens.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { RateLimitStore } from '../stores/rate-limits.js';
import type { TextStore } from '../stores/texts.js';

const unused = (what: string) => () =>
  Promise.reject(new Error(`${what} is not used in this test.`));

/** A galaxy store for app tests that never touch galaxies: every call fails. */
export const unusedGalaxyStore: GalaxyStore<GalaxyState> = {
  load: unused('galaxies.load'),
  save: unused('galaxies.save'),
  create: unused('galaxies.create'),
  overwrite: unused('galaxies.overwrite'),
  list: unused('galaxies.list'),
  summaries: unused('galaxies.summaries'),
};

/** A text store for app tests that never resolve text: every call fails. */
export const unusedTextStore: TextStore = {
  findMany: unused('texts.findMany'),
  recordFirstReads: unused('texts.recordFirstReads'),
  deleteGalaxy: unused('texts.deleteGalaxy'),
};

/** An invite store for app tests that never use invite codes: every call fails. */
export const unusedInviteStore: InviteStore = {
  create: unused('invites.create'),
  activeFor: unused('invites.activeFor'),
  findActive: unused('invites.findActive'),
  revoke: unused('invites.revoke'),
};

/** Rate-limit counters for app tests without a database: every request is the first one. */
export const uncountedRateLimits: RateLimitStore = { hit: async () => 1 };

/** An account store for app tests that never authenticate with a token: every call fails. */
export const unusedAccountStore: AccountStore = {
  create: unused('accounts.create'),
  findById: unused('accounts.findById'),
  findByEmail: unused('accounts.findByEmail'),
  findByIdentity: unused('accounts.findByIdentity'),
  findByCommander: unused('accounts.findByCommander'),
  update: unused('accounts.update'),
  addCommander: unused('accounts.addCommander'),
};

/** A refresh-token store for app tests that never use sessions: every call fails. */
export const unusedRefreshTokens: RefreshTokenStore = {
  issue: unused('refreshTokens.issue'),
  rotate: unused('refreshTokens.rotate'),
  revoke: unused('refreshTokens.revoke'),
  revokeFamily: unused('refreshTokens.revokeFamily'),
  revokeAccount: unused('refreshTokens.revokeAccount'),
};

/** An email-token store for app tests that never send email: every call fails. */
export const unusedEmailTokens: EmailTokenStore = {
  issue: unused('emailTokens.issue'),
  peek: unused('emailTokens.peek'),
  consume: unused('emailTokens.consume'),
  retireAll: unused('emailTokens.retireAll'),
};

/** A mailer for app tests that never send email: every call fails. */
export const unusedMailer: Mailer = { send: unused('mailer.send') };
