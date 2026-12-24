// The scenario format (AR-0042, 0051): any situation scripted as a seed, then commands and time
// skips. Generation is deterministic and state changes only through commands and actions, so the
// same scenario always builds the same state, in dev (AR-0043), in tests and in the solvability
// suite.
//
// A scenario has no start time of its own: it starts at whatever base time the runner is given
// (the moment it's loaded, or a fixed time in tests), and every step is relative to that. The
// format is a versioned document (AR-0005), so old scenario files can be migrated.
//
// Step types are deliberately few; a new one needs a reason, since every one must stay
// deterministic.

import { z } from 'zod';
import { RejectionCodeSchema } from '../commands/index.js';
import { DevClockSkipRequestSchema } from '../contract/dev-clock.js';
import { defineDocumentType, versionedSchema } from '../storage/index.js';

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** A scenario's name: lowercase words joined by hyphens, the same as its file name. */
export const ScenarioNameSchema = z
  .string()
  .max(60)
  .regex(KEBAB, 'Lowercase words joined by hyphens.');

/**
 * A Commander's label inside a scenario (`a`, `rival`, …): lowercase words joined by hyphens. At
 * most 28 characters, so a dev account's display name (`Dev <label>`, AR-0043) stays within the
 * display name limit.
 */
export const ScenarioLabelSchema = z
  .string()
  .max(28)
  .regex(KEBAB, 'Lowercase words joined by hyphens.');

/** The Commander ID a scenario label gets: `commander-<label>`. */
export const scenarioCommanderId = (label: string): string => `commander-${label}`;

/** A command or action body: an object with a `type`, checked by its registry when the step runs. */
const TypedBodySchema = z.looseObject({ type: z.string().min(1) });

/** Adds a Commander to the galaxy at the current time. */
const AddCommanderStepSchema = z.strictObject({
  step: z.literal('add-commander'),
  label: ScenarioLabelSchema,
});

/**
 * Runs a player command as a labeled Commander. With `expectRejection`, the command must be
 * rejected with that code (the state is unchanged) and the scenario carries on.
 */
const CommandStepSchema = z.strictObject({
  step: z.literal('command'),
  as: ScenarioLabelSchema,
  command: TypedBodySchema,
  expectRejection: RejectionCodeSchema.optional(),
});

/** Moves time forward, by game time or real time (the dev clock's skip shape, AR-0040). */
const SkipStepSchema = z.strictObject({
  step: z.literal('skip'),
  by: DevClockSkipRequestSchema,
});

/** Runs a dev action (AR-0041), sent by a labeled Commander or by no one in particular. */
const DevActionStepSchema = z.strictObject({
  step: z.literal('dev-action'),
  as: ScenarioLabelSchema.optional(),
  action: TypedBodySchema,
  expectRejection: RejectionCodeSchema.optional(),
});

/**
 * Checks the state so far: a labeled Commander's view, the raw galaxy state, or both. Each
 * expected value is matched as a subset: objects need only the keys given, arrays must match
 * element for element, and everything else must be equal.
 */
const ExpectStepSchema = z
  .strictObject({
    step: z.literal('expect'),
    as: ScenarioLabelSchema.optional(),
    view: z.record(z.string(), z.unknown()).optional(),
    state: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((step) => step.view !== undefined || step.state !== undefined, {
    message: 'An expect step checks a view, the state, or both.',
  })
  .refine((step) => step.view === undefined || step.as !== undefined, {
    message: 'Checking a view needs the Commander it belongs to (`as`).',
  });

export const ScenarioStepSchema = z.union([
  AddCommanderStepSchema,
  CommandStepSchema,
  SkipStepSchema,
  DevActionStepSchema,
  ExpectStepSchema,
]);
export type ScenarioStep = z.infer<typeof ScenarioStepSchema>;

/** Version 1 of the scenario format. */
export const ScenarioV1Schema = versionedSchema(1, {
  name: ScenarioNameSchema,
  /** What the scenario sets up and which feature it reaches. */
  description: z.string().min(1).max(500),
  /** The galaxy seed's text (`rootSeed`); the galaxy ID comes from it. */
  seed: z.string().min(1).max(200),
  steps: z.array(ScenarioStepSchema),
});

/** The current scenario format. */
export const ScenarioSchema = ScenarioV1Schema;
export type Scenario = z.infer<typeof ScenarioSchema>;

/** The scenario document type and its migrations (none yet). */
export const SCENARIO_DOCUMENT = defineDocumentType({
  name: 'scenario',
  currentVersion: 1,
  current: ScenarioSchema,
  versions: { 1: ScenarioV1Schema },
  migrations: {},
});
