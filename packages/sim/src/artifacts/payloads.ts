// Each artifact kind's payload schema (AR-0137). A kind's epic adds its entry here, and its
// behavior to the registry (`registry.ts`): Survey Charts and Signature Profiles (AR-0140),
// Processes (E15), Routes (E14), and so on. A kind without an entry can't be made yet.
//
// Pure Zod and nothing else, so the galaxy state schema can check stored payloads without
// importing the rules that use them.

import type { z } from 'zod';
import type { ArtifactKind } from './schema.js';

export const ARTIFACT_PAYLOADS: Partial<Record<ArtifactKind, z.ZodType>> = {};
