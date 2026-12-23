// Every collection the API stores (AR-0015). Startup creates each one's declared indexes.
// Stores add their collection here as they arrive, starting with galaxies (AR-0017) and rate limits (AR-0022).

import { GALAXIES } from '../stores/galaxies.js';
import { RATE_LIMITS } from '../stores/rate-limits.js';
import type { AnyCollectionDefinition } from './collection.js';

export const COLLECTIONS: readonly AnyCollectionDefinition[] = [GALAXIES, RATE_LIMITS];
