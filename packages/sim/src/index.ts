// packages/sim: game rules, procedural generation, timer resolution, command handling and Zod schemas.
// Pure and deterministic: imports only Zod and its own code, never reads the clock (CLAUDE.md architecture rule 1).

/** The workspace package name, used by apps to confirm they import the sim. */
export const SIM_PACKAGE = '@astral-reach/sim';

export * from './rng/index.js';
export * from './seed/index.js';
export * from './time/index.js';
export * from './tuning/index.js';
export * from './storage/index.js';
export * from './generators/index.js';
export * from './galaxy/index.js';
export { DOCUMENT_TYPES } from './documents.js';
export * from './changes/index.js';
export * from './commands/index.js';
export * from './actions/index.js';
export * from './commanders/index.js';
export * from './departments/index.js';
export * from './milestones/index.js';
export * from './favor/index.js';
export * from './civilizations/index.js';
export * from './neglect/index.js';
export * from './timers/index.js';
export * from './contract/index.js';
export * from './views/index.js';
export * from './dev/index.js';
export * from './rules/index.js';
export * from './scenarios/index.js';
export * from './moderation/index.js';
export * from './text/index.js';
export * from './insignia/index.js';
export * from './space/index.js';
export * from './life/index.js';
export * from './survey/index.js';
export * from './nutrillium/index.js';
export * from './travel/index.js';
export * from './materials/index.js';
export * from './refining/index.js';
export * from './survival/index.js';
export * from './artifacts/index.js';
