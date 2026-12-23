// The API's named rate limits (AR-0022). Numbers come from the tuning registry; sign-in (E03)
// and chat (E25, Q113) add their own here.

import { tuning } from '@astral-reach/sim';
import { defineRateLimit } from './rate-limit.js';

/** The general limit on the command and read paths. Per IP until accounts exist (E03). */
export const DEFAULT_LIMIT = defineRateLimit({
  name: 'default',
  windowMs: tuning.engine.defaultRateLimitWindow.value,
  max: tuning.engine.defaultRateLimitMax.value,
  by: ['ip'],
});

/** Local and test only: a low limit to see a 429 by hand (GET /dev/rate-limit-check). */
export const DEV_CHECK_LIMIT = defineRateLimit({
  name: 'dev-check',
  windowMs: tuning.engine.defaultRateLimitWindow.value,
  max: tuning.engine.devRateLimitMax.value,
  by: ['ip'],
});
