// The game's text types (AR-0063). Features register theirs here as they arrive (Enclave profiles,
// species descriptions, successor bios, events, ...), each with templates in the current template
// version. Dev-only types live in dev/dev-text.ts.

import { galaxyHistoryEntry, npcCivilizationName } from '../civilizations/text.js';
import { headBio } from '../departments/head-text.js';
import { enclaveProfile, speciesDescription } from '../life/life-text.js';
import { nativeName, speciesCommonName, speciesName } from '../life/names.js';
import { ariMilestoneMessage, milestoneEventText } from '../milestones/events.js';
import { galaxyName } from '../space/galaxy-name.js';
import { defineTextTypeRegistry } from './types.js';

export const TEXT_TYPES = defineTextTypeRegistry([
  galaxyName,
  nativeName,
  speciesName,
  speciesCommonName,
  speciesDescription,
  enclaveProfile,
  headBio,
  milestoneEventText,
  ariMilestoneMessage,
  npcCivilizationName,
  galaxyHistoryEntry,
]);
