// Every collection the API stores (AR-0015). Startup creates each one's declared indexes.
// Stores add their collection here as they arrive, starting with galaxies (AR-0017), rate limits (AR-0022), accounts (AR-0024) and refresh tokens (AR-0026).

import { ACCOUNTS } from '../stores/accounts.js';
import { GALAXIES } from '../stores/galaxies.js';
import { RATE_LIMITS } from '../stores/rate-limits.js';
import { REFRESH_TOKENS } from '../stores/refresh-tokens.js';
import type { AnyCollectionDefinition } from './collection.js';

export const COLLECTIONS: readonly AnyCollectionDefinition[] = [
  ACCOUNTS,
  GALAXIES,
  RATE_LIMITS,
  REFRESH_TOKENS,
];
