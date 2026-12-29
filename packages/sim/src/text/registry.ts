// The game's text types (AR-0063). Features register theirs here as they arrive (Enclave profiles,
// species descriptions, successor bios, events, ...), each with templates in the current template
// version. Dev-only types live in dev/dev-text.ts.

import { galaxyName } from '../space/galaxy-name.js';
import { defineTextTypeRegistry } from './types.js';

export const TEXT_TYPES = defineTextTypeRegistry([galaxyName]);
