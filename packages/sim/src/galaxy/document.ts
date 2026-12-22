import { defineDocumentType } from '../storage/index.js';
import { GalaxyStateSchema, GalaxyStateV1Schema } from './state.js';

/** The galaxy document type and its migrations (none yet). */
export const GALAXY_DOCUMENT = defineDocumentType({
  name: 'galaxy',
  currentVersion: 1,
  current: GalaxyStateSchema,
  versions: { 1: GalaxyStateV1Schema },
  migrations: {},
});
