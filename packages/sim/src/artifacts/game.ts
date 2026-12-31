// The game's artifact kinds (AR-0137), registered by the systems that own them. Kept apart from
// the registry framework so those systems can declare their kinds without an import cycle.

import { REFINING_ARTIFACT_KINDS } from '../refining/processes.js';
import { SURVEY_ARTIFACT_KINDS } from '../survey/charts.js';
import { SURVIVAL_ARTIFACT_KINDS } from '../survival/pathogen-artifacts.js';
import { createArtifactRegistry } from './registry.js';

/** Survey Charts and Signature Profiles (AR-0140), Processes (AR-0159), Pathogen Profiles and Treatment Protocols (AR-0170); later epics add theirs. */
export const ARTIFACT_REGISTRY = createArtifactRegistry([
  ...SURVEY_ARTIFACT_KINDS,
  ...REFINING_ARTIFACT_KINDS,
  ...SURVIVAL_ARTIFACT_KINDS,
]);
