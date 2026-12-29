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
  NEGLECT_WATCH_PART,
  STARTING_PARTS,
  type StartingContext,
  type StartingPart,
  type StartingParts,
} from './starting-state.js';
export { applyPlayerCommand, recordActivity, recordVisit } from './activity.js';
