// Every stored document type the game ships. Add a type here when its ticket defines it; a test
// checks each one's migration chain (AR-0005). It sits above storage/ so document types can
// import storage/ without a cycle.

import { GALAXY_DOCUMENT } from './galaxy/index.js';
import { SCENARIO_DOCUMENT } from './scenarios/index.js';
import type { DocumentType } from './storage/index.js';
import { TEXT_DOCUMENT } from './text/index.js';

export const DOCUMENT_TYPES: readonly DocumentType[] = [
  GALAXY_DOCUMENT,
  SCENARIO_DOCUMENT,
  TEXT_DOCUMENT,
];
