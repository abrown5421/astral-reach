// The root of a galaxy's stored state (0004, 0002, 0031; CLAUDE.md architecture rules 6, 8, 9, 11).
//
// It holds only what can't be generated: player-caused changes, pending timers, Commanders and
// bookkeeping. Generated content (sectors, systems, bodies, life) is never stored; it is
// regenerated from `seed` with the pinned `generatorVersion` and the changes are laid on top.
//
// The state is plain JSON data: no classes, functions or Dates. Times are integer epoch ms.

import { z } from 'zod';
import { ChangeIndexSchema } from '../changes/schema.js';
import { SeedSchema, seedToHex } from '../seed/index.js';
import { TimerSchema } from '../timers/schema.js';
import type { Seed } from '../rng/index.js';
import {
  TemplateVersionSchema,
  versionedSchema,
  type GeneratorVersion,
  type TemplateVersion,
} from '../storage/index.js';
import { CURRENT_TEMPLATE_VERSION } from '../text/version.js';
import { RealTimestampSchema } from '../time/index.js';

/** A deterministic ID: a lowercase prefix and a sequence number, e.g. `timer-42`. */
export const EntityIdSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*-\d+$/);
export type EntityId = z.infer<typeof EntityIdSchema>;

/** A Commander's ID (assigned by the API from the account; its shape is E03's). */
export const CommanderIdSchema = z.string().min(1);

/** A galaxy's ID: `galaxy-` and 32 hex digits, derived from its seed (`galaxyIdFor`). */
export const GalaxyIdSchema = z.string().regex(/^galaxy-[0-9a-f]{32}$/, 'Not a galaxy ID.');
export type CommanderId = z.infer<typeof CommanderIdSchema>;

/** A Commander in version 1 of the galaxy document. */
export const CommanderStateV1Schema = z.object({
  id: CommanderIdSchema,
  joinedAt: RealTimestampSchema,
});

/** A Commander in the galaxy. Placeholder shape: later epics extend it. */
export const CommanderStateSchema = CommanderStateV1Schema.extend({
  /**
   * Set when the Commander's account was deleted or closed (AR-0037, decision 0112): the
   * Commander stays in the galaxy with no owner, and E09 makes it dormant and subject to neglect
   * decay. Absent while someone owns it.
   */
  ownerlessSince: RealTimestampSchema.optional(),
});
export type CommanderState = z.infer<typeof CommanderStateSchema>;

/** Version 1 of the galaxy document. */
export const GalaxyStateV1Schema = versionedSchema(1, {
  /** Derived from the seed: `galaxy-<32 hex digits>`. */
  galaxyId: GalaxyIdSchema,
  seed: SeedSchema,
  /** When the galaxy started (its calendar's Year 1, 0104). */
  createdAt: RealTimestampSchema,
  /** The latest time the state has been advanced to (timers resolve lazily up to here, 0002). */
  advancedTo: RealTimestampSchema,
  /** Optimistic concurrency: starts at 0; the API increments it on every save (E02, rule 11). */
  stateVersion: z.number().int().min(0),
  /** The next sequence number: deterministic IDs and tie-breaking. Only ever grows. */
  sequence: z.number().int().min(0),
  /** Commanders in this galaxy, keyed by ID. */
  commanders: z.record(CommanderIdSchema, CommanderStateV1Schema),
  /** Player-caused changes to generated content, indexed by entity path, each in sequence order (AR-0008). */
  changes: ChangeIndexSchema,
  /** Pending timers, kept in resolution order: end time, then sequence (AR-0010). */
  timers: z.array(TimerSchema),
});

/** Version 2 (AR-0037): Commanders may be ownerless. Otherwise the same as version 1. */
export const GalaxyStateV2Schema = GalaxyStateV1Schema.extend({
  schemaVersion: z.literal(2),
  /** Commanders in this galaxy, keyed by ID. */
  commanders: z.record(CommanderIdSchema, CommanderStateSchema),
});

/**
 * Version 3 (AR-0063): the galaxy pins the template version its text renders with (0093), next to
 * its generator version. Otherwise the same as version 2.
 */
export const GalaxyStateV3Schema = GalaxyStateV2Schema.extend({
  schemaVersion: z.literal(3),
  templateVersion: TemplateVersionSchema,
});

/** The current galaxy state schema. */
export const GalaxyStateSchema = GalaxyStateV3Schema;
export type GalaxyState = z.infer<typeof GalaxyStateSchema>;

/** The galaxy ID for a seed. */
export function galaxyIdFor(seed: Seed): string {
  return `galaxy-${seedToHex(seed)}`;
}

/**
 * A new, empty galaxy state. `now` (epoch ms) is passed in; the sim never reads the clock. It pins
 * the current template version unless given another.
 */
export function createGalaxyState(
  seed: Seed,
  generatorVersion: GeneratorVersion,
  now: number,
  templateVersion: TemplateVersion = CURRENT_TEMPLATE_VERSION,
): GalaxyState {
  return GalaxyStateSchema.parse({
    schemaVersion: 3,
    generatorVersion,
    templateVersion,
    galaxyId: galaxyIdFor(seed),
    seed: [...seed],
    createdAt: now,
    advancedTo: now,
    stateVersion: 0,
    sequence: 0,
    commanders: {},
    changes: {},
    timers: [],
  });
}

const PrefixSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);

/**
 * The next deterministic ID with `prefix` (`timer` → `timer-0`, `timer-1`, ...) and the state with
 * its sequence advanced. The same operations in the same order always give the same IDs.
 */
export function nextId(
  state: GalaxyState,
  prefix: string,
): { readonly id: EntityId; readonly state: GalaxyState } {
  if (!PrefixSchema.safeParse(prefix).success) {
    throw new Error(`An ID prefix is lowercase words joined by hyphens (got "${prefix}").`);
  }
  return { id: `${prefix}-${state.sequence}`, state: { ...state, sequence: state.sequence + 1 } };
}
