export {
  addCommander,
  commanderSeed,
  nextCommanderId,
  placeCommanders,
  usedRegions,
  type AddCommanderResult,
  type NewCommander,
} from './add-commander.js';
export {
  COMMANDER_RECORD_PART,
  defineStartingParts,
  STARTING_PARTS,
  type StartingContext,
  type StartingPart,
  type StartingParts,
} from './starting-state.js';
export { recordActivity, recordVisit } from './activity.js';
