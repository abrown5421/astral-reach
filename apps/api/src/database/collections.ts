// Every collection the API stores (AR-0015). Startup creates each one's declared indexes.
// Stores add their collection here as they arrive: galaxies (AR-0017), rate limits (AR-0022),
// accounts (AR-0024), refresh tokens (AR-0026), email tokens (AR-0029), texts (AR-0066) and invite codes (AR-0095). The dev outbox
// (AR-0029) exists only where dev tools do.

import { DEV_OUTBOX, usesDevOutbox } from '../email/mailer.js';
import { devToolsAllowed, type AppEnv } from '../settings.js';
import { DEV_CLOCK } from '../stores/dev-clock.js';
import { DEV_SCENARIOS } from '../stores/dev-scenarios.js';
import { ACCOUNTS } from '../stores/accounts.js';
import { EMAIL_TOKENS } from '../stores/email-tokens.js';
import { GALAXIES } from '../stores/galaxies.js';
import { INVITES } from '../stores/invites.js';
import { RATE_LIMITS } from '../stores/rate-limits.js';
import { REFRESH_TOKENS } from '../stores/refresh-tokens.js';
import { TEXTS } from '../stores/texts.js';
import type { AnyCollectionDefinition } from './collection.js';

export const COLLECTIONS: readonly AnyCollectionDefinition[] = [
  ACCOUNTS,
  EMAIL_TOKENS,
  GALAXIES,
  INVITES,
  RATE_LIMITS,
  REFRESH_TOKENS,
  TEXTS,
];

/** The collections an environment uses: every one, plus the dev outbox and dev clock in local and test. */
export function collectionsFor(appEnv: AppEnv): readonly AnyCollectionDefinition[] {
  const dev = [
    ...(usesDevOutbox(appEnv) ? [DEV_OUTBOX] : []),
    ...(devToolsAllowed(appEnv) ? [DEV_CLOCK, DEV_SCENARIOS] : []),
  ];
  return [...COLLECTIONS, ...dev];
}
