// Every stored document type the game ships. Add a type here when its ticket defines it; a test
// checks each one's migration chain (AR-0005).

import type { DocumentType } from './migrate.js';

export const DOCUMENT_TYPES: readonly DocumentType[] = [];
