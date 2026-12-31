// The root of a galaxy's stored state (0004, 0002, 0031; CLAUDE.md architecture rules 6, 8, 9, 11).
//
// It holds only what can't be generated: player-caused changes, pending timers, Commanders and
// bookkeeping. Generated content (sectors, systems, bodies, life) is never stored; it is
// regenerated from `seed` with the pinned `generatorVersion` and the changes are laid on top.
//
// The state is plain JSON data: no classes, functions or Dates. Times are integer epoch ms.

import { z } from 'zod';
import { ArtifactIdSchema, ArtifactSchema } from '../artifacts/schema.js';
import { ChangeIndexSchema } from '../changes/schema.js';
import { CommanderScansSchema, CommanderScansV1Schema } from '../survey/scan-schema.js';
import { GameEventSchema } from '../commands/events.js';
import { CommanderDepartmentsSchema, CommanderDepartmentsV1Schema } from '../departments/schema.js';
import { CommanderTasksSchema } from '../departments/tasks-schema.js';
import {
  CommanderFavorSchema,
  CommanderFavorV1Schema,
  CommanderFavorV2Schema,
  CommanderFavorV3Schema,
  CommanderFavorV4Schema,
  CommanderFavorV5Schema,
  CommanderFavorV6Schema,
} from '../favor/schema.js';
import { CommanderMilestonesSchema, CommanderMilestonesV1Schema } from '../milestones/state.js';
import {
  CommanderEndSchema,
  HistoryEntrySchema,
  NpcCivilizationIdSchema,
  NpcCivilizationSchema,
} from '../civilizations/schema.js';
import { CommanderIdSchema, type CommanderId } from './ids.js';
import { CommanderKnowledgeSchema } from '../survey/schema.js';
import { CommanderNutrilliumSchema } from '../nutrillium/schema.js';
import { JumpDriveSchema } from '../travel/drive-schema.js';
import { DepositFaceSchema } from '../materials/face-schema.js';
import { CommanderRefinerySchema } from '../refining/refinery-schema.js';
import { CommanderHuntingSchema } from '../survival/hunting-schema.js';
import { CommanderInjuriesSchema } from '../survival/injuries-schema.js';
import { CommanderMedicineSchema } from '../survival/medicine-schema.js';
import {
  CommanderOutbreaksSchema,
  CommanderOutbreaksV1Schema,
} from '../survival/outbreaks-schema.js';
import { CommanderPassengersSchema } from '../survival/passengers-schema.js';
import { CommanderStoresSchema, CommanderStoresV1Schema } from '../survival/stores-schema.js';
import { CommanderStockpilesSchema } from '../materials/stockpile-schema.js';
import { ResidualOreSchema } from '../travel/residual-schema.js';
import { VesselSchema } from '../travel/schema.js';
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

export { CommanderIdSchema, type CommanderId };

/** A deterministic ID: a lowercase prefix and a sequence number, e.g. `timer-42`. */
export const EntityIdSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*-\d+$/);
export type EntityId = z.infer<typeof EntityIdSchema>;

/**
 * A galaxy's ID: `galaxy-` and 32 hex digits. Dev galaxies, scenarios and tests derive it from the
 * seed (`galaxyIdFor`); galaxies made by Begin Expedition get a random one (AR-0091), so the ID
 * never reveals the hidden seed.
 */
export const GalaxyIdSchema = z.string().regex(/^galaxy-[0-9a-f]{32}$/, 'Not a galaxy ID.');

/** A Commander in version 1 of the galaxy document. */
export const CommanderStateV1Schema = z.object({
  id: CommanderIdSchema,
  joinedAt: RealTimestampSchema,
});

/** A Commander in version 2–4 of the galaxy document. */
export const CommanderStateV2Schema = CommanderStateV1Schema.extend({
  /**
   * Set when the Commander's account was deleted or closed (AR-0037, decision 0112): the
   * Commander stays in the galaxy with no owner, and E09 makes it dormant and subject to neglect
   * decay. Absent while someone owns it.
   */
  ownerlessSince: RealTimestampSchema.optional(),
});

/** Whether a Commander has an owner: `ownerless` once its account is deleted or closed (0112). */
export const CommanderStatusSchema = z.enum(['active', 'ownerless']);
export type CommanderStatus = z.infer<typeof CommanderStatusSchema>;

/** A Commander's starting region (AR-0076): its index (1–25) and the arrival system there. */
export const CommanderStartSchema = z.object({
  regionIndex: z.number().int().min(1).max(25),
  arrivalSystemId: z.string().min(1),
});
export type CommanderStart = z.infer<typeof CommanderStartSchema>;

/**
 * A Commander in the galaxy (AR-0092): a player's role in it. Later epics add their starting
 * state through starting parts (commanders/), mostly outside this record.
 */
export const CommanderStateSchema = CommanderStateV2Schema.extend({
  status: CommanderStatusSchema,
  /**
   * The Player Account that owns it (`account-…`), recorded by Begin Expedition (E09). Absent for
   * Commanders placed by dev tools and scenarios (their accounts link from the account side) and
   * once the Commander is ownerless.
   */
  accountId: z
    .string()
    .regex(/^account-[0-9a-f]{32}$/)
    .optional(),
  /** Where it started; absent for Commanders placed by dev tools, scenarios and tests. */
  start: CommanderStartSchema.optional(),
  /** The last command the Commander sent (0096 Y1: activity); `joinedAt` until then. */
  lastActivityAt: RealTimestampSchema,
  /** The last time the Commander's player looked at the galaxy (the "while you were away" report). */
  lastVisitAt: RealTimestampSchema,
  /**
   * When the Commander last came back after being away (AR-0125): the first visit after a gap of
   * an hour or more. Absent until then, meaning since they joined. The offline favor floor holds
   * until they have been back for 12 real hours.
   */
  returnedAt: RealTimestampSchema.optional(),
  /**
   * How the Commander's game ended (AR-0128, AR-0129): their civilization fell or they retired,
   * and it became a Successor or Heir State. Absent while it goes on; their commands stop.
   */
  ended: CommanderEndSchema.optional(),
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
  commanders: z.record(CommanderIdSchema, CommanderStateV2Schema),
});

/**
 * Version 3 (AR-0063): the galaxy pins the template version its text renders with (0093), next to
 * its generator version. Otherwise the same as version 2.
 */
export const GalaxyStateV3Schema = GalaxyStateV2Schema.extend({
  schemaVersion: z.literal(3),
  templateVersion: TemplateVersionSchema,
});

/** Whether a galaxy takes new Commanders (0007, 0009): enrolling, then closed for good. */
export const GalaxyStatusSchema = z.enum(['enrolling', 'closed']);
export type GalaxyStatus = z.infer<typeof GalaxyStatusSchema>;

/** A galaxy's enrollment (AR-0091; 0007, 0009, 0096). */
export const EnrollmentSchema = z.object({
  status: GalaxyStatusSchema,
  /** When the enrollment window ends (Q117). Enrollment ends then, or at 25 Commanders. */
  windowEndsAt: RealTimestampSchema,
  /** When enrollment ended. Set once the galaxy is closed. */
  closedAt: RealTimestampSchema.optional(),
});
export type Enrollment = z.infer<typeof EnrollmentSchema>;

/**
 * Version 4 (AR-0091): the galaxy records its enrollment, so the server can find the enrolling
 * galaxy and close it. Otherwise the same as version 3.
 */
export const GalaxyStateV4Schema = GalaxyStateV3Schema.extend({
  schemaVersion: z.literal(4),
  enrollment: EnrollmentSchema,
});

/**
 * Version 5 (AR-0092): Commanders record their status, account, starting region and activity and
 * visit times. Otherwise the same as version 4.
 */
export const GalaxyStateV5Schema = GalaxyStateV4Schema.extend({
  schemaVersion: z.literal(5),
  commanders: z.record(CommanderIdSchema, CommanderStateSchema),
});

/**
 * Version 6 (AR-0098): each Commander's recent events, kept for the "while you were away" report.
 * Otherwise the same as version 5.
 */
export const GalaxyStateV6Schema = GalaxyStateV5Schema.extend({
  schemaVersion: z.literal(6),
  /**
   * Each Commander's most recent events (those they may perceive), oldest first, capped at
   * `tuning.engine.eventLogLimit`. Ownerless Commanders keep none.
   */
  eventLogs: z.record(CommanderIdSchema, z.array(GameEventSchema)),
});

/**
 * Version 7 (AR-0101): each Commander's departments (0055, 0097). Otherwise the same as version 6.
 */
export const GalaxyStateV7Schema = GalaxyStateV6Schema.extend({
  schemaVersion: z.literal(7),
  /** Each Commander's departments, added by the departments starting part. */
  departments: z.record(CommanderIdSchema, CommanderDepartmentsV1Schema),
});

/** Version 8 (AR-0102): each Commander's department tasks. Otherwise the same as version 7. */
export const GalaxyStateV8Schema = GalaxyStateV7Schema.extend({
  schemaVersion: z.literal(8),
  /** Each Commander's running and queued tasks; a Commander with none may have no entry. */
  tasks: z.record(CommanderIdSchema, CommanderTasksSchema),
});

/**
 * Version 9 (AR-0106): department heads have traits, and a vacant department holds its crew
 * candidates. Otherwise the same as version 8.
 */
export const GalaxyStateV9Schema = GalaxyStateV8Schema.extend({
  schemaVersion: z.literal(9),
  departments: z.record(CommanderIdSchema, CommanderDepartmentsSchema),
});

/**
 * Version 10 (AR-0112): each Commander's awarded milestones. Otherwise the same as version 9. A
 * Commander with no entry has none yet.
 */
export const GalaxyStateV10Schema = GalaxyStateV9Schema.extend({
  schemaVersion: z.literal(10),
  milestones: z.record(CommanderIdSchema, CommanderMilestonesV1Schema),
});

/**
 * Version 11 (AR-0115): each Commander's milestones also count the milestone events they have
 * closed. Otherwise the same as version 10.
 */
export const GalaxyStateV11Schema = GalaxyStateV10Schema.extend({
  schemaVersion: z.literal(11),
  milestones: z.record(CommanderIdSchema, CommanderMilestonesSchema),
});

/**
 * Version 12 (AR-0118): each Commander's favor with each holder, and their favor log. Otherwise
 * the same as version 11.
 */
export const GalaxyStateV12Schema = GalaxyStateV11Schema.extend({
  schemaVersion: z.literal(12),
  favor: z.record(CommanderIdSchema, CommanderFavorV1Schema),
});

/**
 * Version 13 (AR-0119): favor records may carry rest shifts and, for A.R.I., the mark of
 * defection. Otherwise the same as version 12.
 */
export const GalaxyStateV13Schema = GalaxyStateV12Schema.extend({
  schemaVersion: z.literal(13),
  favor: z.record(CommanderIdSchema, CommanderFavorV2Schema),
});

/**
 * Version 14 (AR-0122): faction favor records may carry the time of the faction's last severe
 * event. Otherwise the same as version 13.
 */
export const GalaxyStateV14Schema = GalaxyStateV13Schema.extend({
  schemaVersion: z.literal(14),
  favor: z.record(CommanderIdSchema, CommanderFavorV3Schema),
});

/**
 * Version 15 (AR-0124): a Commander's favor may carry their Atrocities. Otherwise the same as
 * version 14.
 */
export const GalaxyStateV15Schema = GalaxyStateV14Schema.extend({
  schemaVersion: z.literal(15),
  favor: z.record(CommanderIdSchema, CommanderFavorV4Schema),
});

/**
 * Version 16 (AR-0123): faction records may carry their time at Friendly or better, and a
 * Commander's favor the loyalist underground and the time of a purge. Otherwise the same as
 * version 15.
 */
export const GalaxyStateV16Schema = GalaxyStateV15Schema.extend({
  schemaVersion: z.literal(16),
  favor: z.record(CommanderIdSchema, CommanderFavorV5Schema),
});

/**
 * Version 17 (AR-0125): Commanders may carry the time they last came back after being away.
 * Otherwise the same as version 16.
 */
export const GalaxyStateV17Schema = GalaxyStateV16Schema.extend({
  schemaVersion: z.literal(17),
});

/**
 * Version 18 (AR-0126): a Commander's favor may carry their collapse stage, Crisis and fall.
 * Otherwise the same as version 17.
 */
export const GalaxyStateV18Schema = GalaxyStateV17Schema.extend({
  schemaVersion: z.literal(18),
  favor: z.record(CommanderIdSchema, CommanderFavorV6Schema),
});

/**
 * Version 19 (AR-0127): a Commander's favor may carry the recovery actions they have taken.
 * Otherwise the same as version 18.
 */
export const GalaxyStateV19Schema = GalaxyStateV18Schema.extend({
  schemaVersion: z.literal(19),
  favor: z.record(CommanderIdSchema, CommanderFavorSchema),
});

/**
 * Version 20 (AR-0128): the NPC civilizations Commanders' civilizations became or lost parts to
 * (Breakaways, Successor States, Heir States), the galaxy's history, and how a Commander's game
 * ended. Otherwise the same as version 19.
 */
export const GalaxyStateV20Schema = GalaxyStateV19Schema.extend({
  schemaVersion: z.literal(20),
  civilizations: z.record(NpcCivilizationIdSchema, NpcCivilizationSchema),
  history: z.array(HistoryEntrySchema),
});

/**
 * Version 21 (AR-0132): each Commander's knowledge (0100 S1): systems visited or charted, bodies
 * found and the survey level done on each. Otherwise the same as version 20.
 */
export const GalaxyStateV21Schema = GalaxyStateV20Schema.extend({
  schemaVersion: z.literal(21),
  /** Each Commander's knowledge; a Commander with no entry knows only what arrival shows. */
  knowledge: z.record(CommanderIdSchema, CommanderKnowledgeSchema),
});

/**
 * Version 22 (AR-0137): artifacts, the saved and tradeable knowledge each civilization holds
 * (0100 S6). Otherwise the same as version 21.
 */
export const GalaxyStateV22Schema = GalaxyStateV21Schema.extend({
  schemaVersion: z.literal(22),
  /** Every artifact, by ID; each belongs to a civilization (its Commander ID). */
  artifacts: z.record(ArtifactIdSchema, ArtifactSchema),
});

/**
 * Version 23 (AR-0138): each Commander's scan results (0078 98a): the scan points placed on each
 * body's board and their readings. Otherwise the same as version 22.
 */
export const GalaxyStateV23Schema = GalaxyStateV22Schema.extend({
  schemaVersion: z.literal(23),
  /** Each Commander's scan boards, keyed `<systemId>/<bodyId>`. */
  scans: z.record(CommanderIdSchema, CommanderScansV1Schema),
});

/**
 * Version 24 (AR-0139): each scan board also keeps its Core Samples (0100 S4). Otherwise the same
 * as version 23.
 */
export const GalaxyStateV24Schema = GalaxyStateV23Schema.extend({
  schemaVersion: z.literal(24),
  /** Each Commander's scan boards, keyed `<systemId>/<bodyId>`. */
  scans: z.record(CommanderIdSchema, CommanderScansSchema),
});

/**
 * Version 25 (AR-0146): each Commander's Nutrillium (0102): stock per behavior, settled at a time,
 * containment linings and the vent order. Otherwise the same as version 24.
 */
export const GalaxyStateV25Schema = GalaxyStateV24Schema.extend({
  schemaVersion: z.literal(25),
  /**
   * Each Commander's Nutrillium; a Commander with no entry has their starting stock, rolled from
   * their seed, as of when they joined.
   */
  nutrillium: z.record(CommanderIdSchema, CommanderNutrilliumSchema),
});

/**
 * Version 26 (AR-0148): where each Commander's vessel is: its system and the body it orbits.
 * Otherwise the same as version 25.
 */
export const GalaxyStateV26Schema = GalaxyStateV25Schema.extend({
  schemaVersion: z.literal(26),
  /**
   * Each Commander's vessel once it has moved; a Commander with no entry holds near the stars of
   * their arrival system.
   */
  vessels: z.record(CommanderIdSchema, VesselSchema),
});

/**
 * Version 27 (AR-0149): each Commander's jump drive: its stage and the parts still damaged.
 * Otherwise the same as version 26.
 */
export const GalaxyStateV27Schema = GalaxyStateV26Schema.extend({
  schemaVersion: z.literal(27),
  /**
   * Each Commander's jump drive once it has changed; a Commander with no entry has the drive as it
   * arrived: stage 1, with the parts that are always damaged.
   */
  jumpDrives: z.record(CommanderIdSchema, JumpDriveSchema),
});

/**
 * Version 28 (AR-0151): residual ore taken from systems, regrowing to its floor. Otherwise the same
 * as version 27.
 */
export const GalaxyStateV28Schema = GalaxyStateV27Schema.extend({
  schemaVersion: z.literal(28),
  /** Residual ore by system ID, where some was taken; a system with no entry is at its floor. */
  residualOre: z.record(z.string(), ResidualOreSchema),
});

/**
 * Version 29 (AR-0154): each Commander's stockpiles of materials, for now the vessel's cargo hold.
 * Otherwise the same as version 28.
 */
export const GalaxyStateV29Schema = GalaxyStateV28Schema.extend({
  schemaVersion: z.literal(29),
  /** Each Commander's stockpiles once something is stored; a Commander with no entry has none. */
  stockpiles: z.record(CommanderIdSchema, CommanderStockpilesSchema),
});

/**
 * Version 30 (AR-0155): deposits' accessible faces where someone mined them. Otherwise the same as
 * version 29.
 */
export const GalaxyStateV30Schema = z.strictObject({
  // Spread rather than extended: thirty nested extends are too deep for TypeScript (TS2589).
  ...GalaxyStateV29Schema.shape,
  schemaVersion: z.literal(30),
  /** Faces by deposit (`faceKey`), where some was mined; a deposit with no entry is full. */
  faces: z.record(z.string(), DepositFaceSchema),
});

/**
 * Version 31 (AR-0158): each Commander's refinery records (recent test batches). Otherwise the
 * same as version 30.
 */
export const GalaxyStateV31Schema = z.strictObject({
  ...GalaxyStateV30Schema.shape,
  schemaVersion: z.literal(31),
  /** Refinery records by Commander, once one has run a test batch. */
  refinery: z.record(CommanderIdSchema, CommanderRefinerySchema),
});

/**
 * Version 32 (AR-0163): each Commander's ship stores (food, tanks, Medpacs, A.R.I. Credits).
 * Otherwise the same as version 31.
 */
export const GalaxyStateV32Schema = z.strictObject({
  ...GalaxyStateV31Schema.shape,
  schemaVersion: z.literal(32),
  /** Ship stores by Commander; one with no entry has the stores their manifest rolled (storesOf). */
  stores: z.record(CommanderIdSchema, CommanderStoresV1Schema),
});

/**
 * Version 33 (AR-0164): ship stores carry the rationing policy. Otherwise the same as version 32.
 */
export const GalaxyStateV33Schema = z.strictObject({
  ...GalaxyStateV32Schema.shape,
  schemaVersion: z.literal(33),
  /** Ship stores by Commander; one with no entry has the stores their manifest rolled (storesOf). */
  stores: z.record(CommanderIdSchema, CommanderStoresSchema),
});

/**
 * Version 34 (AR-0165): each Commander's passengers (asleep, awake, the standing wake order).
 * Otherwise the same as version 33.
 */
export const GalaxyStateV34Schema = z.strictObject({
  ...GalaxyStateV33Schema.shape,
  schemaVersion: z.literal(34),
  /** Passengers by Commander; one with no entry has every passenger asleep (passengersOf). */
  passengers: z.record(CommanderIdSchema, CommanderPassengersSchema),
});

/**
 * Version 35 (AR-0166): what each Commander knows of the species they hunt. Otherwise the same as
 * version 34.
 */
export const GalaxyStateV35Schema = z.strictObject({
  ...GalaxyStateV34Schema.shape,
  schemaVersion: z.literal(35),
  /** Hunting knowledge by Commander; one with no entry knows no species yet (huntingOf). */
  hunting: z.record(CommanderIdSchema, CommanderHuntingSchema),
});

/**
 * Version 36 (AR-0167): each Commander's injured crew. Otherwise the same as version 35.
 */
export const GalaxyStateV36Schema = z.strictObject({
  ...GalaxyStateV35Schema.shape,
  schemaVersion: z.literal(36),
  /** Injured crew by Commander; one with no entry has no one injured (injuriesOf). */
  injuries: z.record(CommanderIdSchema, CommanderInjuriesSchema),
});

/**
 * Version 37 (AR-0168): each Commander's outbreaks among the crew. Otherwise the same as version 36.
 */
export const GalaxyStateV37Schema = z.strictObject({
  ...GalaxyStateV36Schema.shape,
  schemaVersion: z.literal(37),
  /** Outbreaks by Commander; one with no entry has none (outbreaksOf). */
  outbreaks: z.record(CommanderIdSchema, CommanderOutbreaksV1Schema),
});

/**
 * Version 38 (AR-0169): each Commander's medicine (treatments researched, resistance, doses in
 * stock). Otherwise the same as version 37.
 */
export const GalaxyStateV38Schema = z.strictObject({
  ...GalaxyStateV37Schema.shape,
  schemaVersion: z.literal(38),
  /** Medicine by Commander; one with no entry has nothing researched (medicineOf). */
  medicine: z.record(CommanderIdSchema, CommanderMedicineSchema),
});

/** The current galaxy state schema. */
/**
 * Version 39 (AR-0170): each outbreak carries what the lab knows about its pathogen (test results,
 * candidates ruled out, identified). Otherwise the same as version 38.
 */
export const GalaxyStateV39Schema = z.strictObject({
  ...GalaxyStateV38Schema.shape,
  schemaVersion: z.literal(39),
  /** Outbreaks by Commander; one with no entry has none (outbreaksOf). */
  outbreaks: z.record(CommanderIdSchema, CommanderOutbreaksSchema),
});

export const GalaxyStateSchema = GalaxyStateV39Schema;
export type GalaxyState = z.infer<typeof GalaxyStateSchema>;

/** The galaxy ID for a seed. */
export function galaxyIdFor(seed: Seed): string {
  return `galaxy-${seedToHex(seed)}`;
}

export interface GalaxyStateOptions {
  /** The template version to pin; the current one by default. */
  readonly templateVersion?: TemplateVersion;
  /** The galaxy's ID; derived from the seed by default (`galaxyIdFor`). */
  readonly galaxyId?: string;
  /**
   * The galaxy's enrollment. By default it is closed from the start: only Begin Expedition opens
   * galaxies to new Commanders (`createEnrollingGalaxy`); dev galaxies, scenarios and tests place
   * their Commanders directly.
   */
  readonly enrollment?: Enrollment;
}

/**
 * A new, empty galaxy state. `now` (epoch ms) is passed in; the sim never reads the clock. It pins
 * the current template version unless given another.
 */
export function createGalaxyState(
  seed: Seed,
  generatorVersion: GeneratorVersion,
  now: number,
  options: GalaxyStateOptions = {},
): GalaxyState {
  const {
    templateVersion = CURRENT_TEMPLATE_VERSION,
    galaxyId = galaxyIdFor(seed),
    enrollment = { status: 'closed', windowEndsAt: now, closedAt: now },
  } = options;
  return GalaxyStateSchema.parse({
    schemaVersion: 39,
    generatorVersion,
    templateVersion,
    galaxyId,
    seed: [...seed],
    createdAt: now,
    advancedTo: now,
    stateVersion: 0,
    sequence: 0,
    commanders: {},
    changes: {},
    timers: [],
    enrollment,
    eventLogs: {},
    departments: {},
    milestones: {},
    tasks: {},
    favor: {},
    civilizations: {},
    history: [],
    knowledge: {},
    artifacts: {},
    scans: {},
    nutrillium: {},
    vessels: {},
    jumpDrives: {},
    residualOre: {},
    stockpiles: {},
    faces: {},
    refinery: {},
    stores: {},
    passengers: {},
    hunting: {},
    injuries: {},
    outbreaks: {},
    medicine: {},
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

/**
 * A Commander placed directly at `now`, as dev tools, scenarios and tests do: active, with no
 * account or starting region. Begin Expedition uses `addCommander` (commanders/) instead.
 */
export function placedCommander(id: CommanderId, now: number): CommanderState {
  return { id, joinedAt: now, status: 'active', lastActivityAt: now, lastVisitAt: now };
}
