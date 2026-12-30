// Favor records (AR-0118; 0029, 0033, 0099): what a Commander's standing with each holder is
// stored as. Favor is one system for every holder: the Commander's internal factions, A.R.I.,
// Enclave civilizations and NPC factions. Other Commanders hold no favor (0033 59g), so a holder ID
// can never name a Commander.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';
import { FavorValueSchema } from './tiers.js';

/** What kind of holder a favor record is with. */
export const FAVOR_HOLDER_KINDS = ['internal-faction', 'ari', 'enclave', 'npc-faction'] as const;
export const FavorHolderKindSchema = z.enum(FAVOR_HOLDER_KINDS);
export type FavorHolderKind = z.infer<typeof FavorHolderKindSchema>;

/** A favor holder's ID: lowercase words joined by hyphens, never a Commander. */
export const FavorHolderIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'A favor holder ID is lowercase words joined by hyphens.')
  .refine((id) => !id.startsWith('commander'), 'Commanders hold no favor (0033 59g).');
export type FavorHolderId = z.infer<typeof FavorHolderIdSchema>;

/** Where a favor change comes from (0099 F4; glossary: Deliberate Change, Ambient Change). */
export const FAVOR_SOURCES = ['deliberate', 'ambient'] as const;
export const FavorSourceSchema = z.enum(FAVOR_SOURCES);
export type FavorSource = z.infer<typeof FavorSourceSchema>;

/** Why favor changed: a reason code the UI turns into words, e.g. `dev-change`. */
export const FavorReasonSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'A favor reason is lowercase words joined by hyphens.')
  .max(60);

/** A Commander's favor with one holder in version 12 of the galaxy document: value and time set. */
export const FavorRecordV1Schema = z.strictObject({
  kind: FavorHolderKindSchema,
  value: FavorValueSchema,
  setAt: RealTimestampSchema,
});

/** A temporary change to a holder's rest point, until `until` (a purge, AR-0123; 0099 F5). */
export const RestShiftSchema = z.strictObject({
  by: z.number().min(-100).max(100),
  until: RealTimestampSchema,
});
export type RestShift = z.infer<typeof RestShiftSchema>;

/**
 * A Commander's favor with one holder in version 13 of the galaxy document: the value and the time
 * it was set. Fading toward the rest point (AR-0119) is computed from these for any later time.
 */
export const FavorRecordV2Schema = FavorRecordV1Schema.extend({
  /** Temporary rest-point changes still running when the value was set. */
  restShifts: z.array(RestShiftSchema).optional(),
  /** A.R.I. after the Commander defected: it no longer fades and never rises (0099 F1, 0080). */
  ariDefected: z.literal(true).optional(),
});

/** A Commander's favor with one holder in versions 14 and 15: adds its last severe event. */
export const FavorRecordV3Schema = FavorRecordV2Schema.extend({
  /** When the faction's last severe event happened (AR-0122): one per absence (0079 63g). */
  severeAt: RealTimestampSchema.optional(),
});

/** A Commander's favor with one holder (version 16 adds its time at Friendly or better). */
export const FavorRecordSchema = FavorRecordV3Schema.extend({
  /**
   * For a conquered people or the underground: the first yearly check that found it at Friendly
   * or better, since when it has stayed there (AR-0123: integration, winning over).
   */
  friendlySince: RealTimestampSchema.optional(),
});
export type FavorRecord = z.infer<typeof FavorRecordSchema>;

/** One change in the favor log. */
export const FavorLogEntrySchema = z.strictObject({
  at: RealTimestampSchema,
  holderId: FavorHolderIdSchema,
  source: FavorSourceSchema,
  reason: FavorReasonSchema,
  /** The change asked for. */
  requested: z.number(),
  /** The change made, after the one-tier cap and the 0–100 limits. */
  applied: z.number(),
  /** The value after the change. */
  value: FavorValueSchema,
  /** For a ripple, the holder whose change caused it (AR-0120). */
  via: FavorHolderIdSchema.optional(),
});
export type FavorLogEntry = z.infer<typeof FavorLogEntrySchema>;

/** How many changes the favor log keeps, newest last. */
export const FAVOR_LOG_LENGTH = 50;

/** A Commander's favor in version 12 of the galaxy document. */
export const CommanderFavorV1Schema = z.strictObject({
  holders: z.record(FavorHolderIdSchema, FavorRecordV1Schema),
  log: z.array(FavorLogEntrySchema).max(FAVOR_LOG_LENGTH),
});

/** A Commander's favor in version 13 of the galaxy document. */
export const CommanderFavorV2Schema = z.strictObject({
  holders: z.record(FavorHolderIdSchema, FavorRecordV2Schema),
  log: z.array(FavorLogEntrySchema).max(FAVOR_LOG_LENGTH),
});

/** A Commander's favor in version 14 of the galaxy document. */
export const CommanderFavorV3Schema = z.strictObject({
  holders: z.record(FavorHolderIdSchema, FavorRecordV3Schema),
  log: z.array(FavorLogEntrySchema).max(FAVOR_LOG_LENGTH),
});

/** The kinds of Atrocity (glossary: Atrocity; AR-0124). */
export const ATROCITY_KINDS = [
  'traced-pathogen',
  'species-extermination',
  'conquered-extermination',
  'purge',
] as const;
export const AtrocityKindSchema = z.enum(ATROCITY_KINDS);
export type AtrocityKind = z.infer<typeof AtrocityKindSchema>;

/** A sector's ID: `s-<column>-<row>`. */
export const SectorIdSchema = z.string().regex(/^s--?\d+--?\d+$/);

/** One Atrocity, kept for good (AR-0124). */
export const AtrocitySchema = z.strictObject({
  kind: AtrocityKindSchema,
  /** The holder it was done to (an Enclave, a conquered people, the A.R.I. Loyalists). */
  victim: FavorHolderIdSchema,
  at: RealTimestampSchema,
  /** Where it happened: holders in this sector learn of it even if they haven't met the Commander. */
  sectorId: SectorIdSchema,
});
export type Atrocity = z.infer<typeof AtrocitySchema>;

/** A Commander's favor in version 15 of the galaxy document: adds their Atrocities. */
export const CommanderFavorV4Schema = CommanderFavorV3Schema.extend({
  /** Every Atrocity the Commander committed, oldest first, kept for good (AR-0124). */
  atrocities: z.array(AtrocitySchema).optional(),
});

/** The loyalist underground after defection (AR-0123; 0079 63f). */
export const UndergroundSchema = z.strictObject({
  /** When the Loyalists went underground. */
  since: RealTimestampSchema,
  /** How much of their former weight remains: 1 at first, shrinking 3% a game year. */
  share: z.number().min(0).max(1),
  /** When the Commander suppressed it (tyrannical conduct): its sabotage stops. */
  suppressedAt: RealTimestampSchema.optional(),
});
export type Underground = z.infer<typeof UndergroundSchema>;

/** The collapse stages (AR-0126; 0082 56a), by combined favor. */
export const COLLAPSE_STAGES = ['unrest', 'rebellion', 'crisis'] as const;
export const CollapseStageSchema = z.enum(COLLAPSE_STAGES);
export type CollapseStage = z.infer<typeof CollapseStageSchema>;

/** A Collapse Crisis (AR-0126; 0082 56a). */
export const CollapseCrisisSchema = z.strictObject({
  openedAt: RealTimestampSchema,
  /** When it ends: game over if combined favor is still Hated and the warning was seen in time. */
  endsAt: RealTimestampSchema,
  /** When the Final Warning opens: the last day. */
  finalWarningAt: RealTimestampSchema,
  /** When the Commander was known to have seen the Final Warning (a stored visit after it). */
  warningSeenAt: RealTimestampSchema.optional(),
});
export type CollapseCrisis = z.infer<typeof CollapseCrisisSchema>;

/** A Commander's collapse stage, its Crisis, and the fall (game over), if it came. */
export const CollapseSchema = z.strictObject({
  stage: CollapseStageSchema,
  /** When the people entered this stage. */
  since: RealTimestampSchema,
  crisis: CollapseCrisisSchema.optional(),
  /** Game over: when the Crisis expired with combined favor still Hated. */
  fallenAt: RealTimestampSchema.optional(),
});
export type Collapse = z.infer<typeof CollapseSchema>;

/** A Commander's favor in versions 16 and 17 of the galaxy document: before collapse stages. */
export const CommanderFavorV5Schema = z.strictObject({
  holders: z.record(FavorHolderIdSchema, FavorRecordSchema),
  log: z.array(FavorLogEntrySchema).max(FAVOR_LOG_LENGTH),
  atrocities: z.array(AtrocitySchema).optional(),
  underground: UndergroundSchema.optional(),
  /** When the Commander purged the underground (AR-0123): sabotage ended for good. */
  purgedAt: RealTimestampSchema.optional(),
});

/** A Commander's favor in version 18 of the galaxy document: adds the collapse stage. */
export const CommanderFavorV6Schema = CommanderFavorV5Schema.extend({
  collapse: CollapseSchema.optional(),
});

/** Autonomy granted to a faction (AR-0127): output and control are paid until it ends. */
export const ConcessionSchema = z.strictObject({
  holderId: FavorHolderIdSchema,
  at: RealTimestampSchema,
  until: RealTimestampSchema,
});
export type Concession = z.infer<typeof ConcessionSchema>;

/** The recovery actions a Commander has taken (AR-0127; 0082 56c). */
export const RecoverySchema = z.strictObject({
  /** Concessions in force (ended ones are dropped when the next is granted). */
  concessions: z.array(ConcessionSchema).optional(),
  /** The last amnesty: one a game year. */
  amnestyAt: RealTimestampSchema.optional(),
  /** When the Commander stepped down; successor choice follows (E23). */
  abdicatedAt: RealTimestampSchema.optional(),
});
export type Recovery = z.infer<typeof RecoverySchema>;

/**
 * A Commander's favor: a record per holder, the capped log of changes, their Atrocities, the
 * loyalist underground after defection, their collapse stage (AR-0126) and the recovery actions
 * taken (AR-0127).
 */
export const CommanderFavorSchema = CommanderFavorV6Schema.extend({
  recovery: RecoverySchema.optional(),
});
export type CommanderFavor = z.infer<typeof CommanderFavorSchema>;
