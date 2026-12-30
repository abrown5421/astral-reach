// Milestone events (AR-0115; 0066 49b, 49i, 0098 M3–M4). Each milestone has its own moment: text
// from the writing layer and a message from A.R.I. Awards that haven't been seen wait in a queue,
// in order; the Commander closes them one at a time with `close-milestone-event`, and the next one
// opens. The queue lives in the sim so every device shows the same order.
//
// - The queue is the awarded milestones after the first `closed` (state.ts): closing one counts it.
// - Each event has two short texts in slots of its own (the Commander and the milestone), written
//   from facts about the milestone alone (templates/v5.ts); AI text comes later (E33).
// - A.R.I. is always an intergalactic empire, vast beyond any Commander (49h).
// - Story beats (49i, M4): each milestone can name a beat; none do until the story work (E34, Q11).
// - The Translocator Schematic events (16, 19, 20) name the piece found; 20's says the Translocator
//   can now be built.

import { z } from 'zod';
import { defineCommand, reject } from '../commands/index.js';
import type { InterfaceStage } from '../contract/interface.js';
import type { GalaxyState } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';
import type { InlineTexts, TextRequest } from '../text/requests.js';
import { textRequest } from '../text/requests.js';
import { TextSubjectIdSchema, textSlot, textSlotId } from '../text/slots.js';
import { defineTextType } from '../text/types.js';
import { viewPart } from '../views/index.js';
import { milestonesOf } from './engine.js';
import { milestone, MILESTONES } from './ladder.js';
import { MILESTONE_COUNT, MilestoneNumberSchema, type MilestoneNumber } from './schema.js';
import type { AwardedMilestone } from './state.js';
import { unlockName } from './unlock-names.js';
import { TRANSLOCATOR_SCHEMATICS, unlocksAt } from './unlocks.js';

/** The story beat each milestone carries (49i, M4): none until the A.R.I. story work (E34, Q11). */
export const MILESTONE_STORY_BEATS: Readonly<Record<MilestoneNumber, string | null>> =
  Object.freeze(
    Object.fromEntries(MILESTONES.map((m) => [m.number, null])) as Record<
      MilestoneNumber,
      string | null
    >,
  );

/** The story beat milestone `number` carries, or null. */
export function storyBeat(number: MilestoneNumber): string | null {
  return MILESTONE_STORY_BEATS[number] ?? null;
}

/** The interface stages as the glossary names them. */
const STAGE_NAMES: Readonly<Record<InterfaceStage, string>> = {
  vessel: 'Vessel',
  'home-system': 'Home System',
  sector: 'Sector',
  galactic: 'Galactic',
};

const milestoneKey = (n: number) => `m${n}`;
const milestoneFlags = z.strictObject(
  Object.fromEntries(MILESTONES.map((m) => [milestoneKey(m.number), z.boolean()])) as Record<
    string,
    z.ZodBoolean
  >,
);
const stageFlags = z.strictObject({
  vessel: z.boolean(),
  homeSystem: z.boolean(),
  sector: z.boolean(),
  galactic: z.boolean(),
});

const MilestoneEventFactsSchema = z.strictObject({
  number: z.number().int().min(1).max(MILESTONE_COUNT),
  name: z.string().min(1).max(24),
  stageName: z.string().min(1).max(12),
  /** The first milestone of its interface stage (Landfall, Outpost, Galactic Presence). */
  stageReached: z.boolean(),
  stage: stageFlags,
  /** Which milestone it is, one flag each (`m1` … `m21`). */
  milestone: milestoneFlags,
  /** The Translocator Schematic piece it unlocks (1–3), or 0. */
  schematic: z.number().int().min(0).max(3),
  schematicFound: z.boolean(),
  /** The piece as a word, for the text. */
  schematicPiece: z.enum(['none', 'first', 'second', 'third']),
  /** All three pieces are held: the Translocator can be built. */
  translocatorReady: z.boolean(),
});
export type MilestoneEventFacts = z.infer<typeof MilestoneEventFactsSchema>;

/** The facts for milestone `number`'s event texts: about the milestone alone. */
export function milestoneEventFacts(number: MilestoneNumber): MilestoneEventFacts {
  const m = milestone(number);
  const previous = number === 1 ? undefined : milestone((number - 1) as MilestoneNumber);
  const unlocks = unlocksAt(number);
  const piece = TRANSLOCATOR_SCHEMATICS.findIndex((id) => unlocks.includes(id)) + 1;
  const schematicAt = TRANSLOCATOR_SCHEMATICS.map(
    (id) => MILESTONES.find((x) => x.unlocks.includes(id))?.number ?? MILESTONE_COUNT,
  );
  return {
    number,
    name: m.name,
    stageName: STAGE_NAMES[m.stage],
    stageReached: previous !== undefined && previous.stage !== m.stage,
    stage: {
      vessel: m.stage === 'vessel',
      homeSystem: m.stage === 'home-system',
      sector: m.stage === 'sector',
      galactic: m.stage === 'galactic',
    },
    milestone: Object.fromEntries(
      MILESTONES.map((x) => [milestoneKey(x.number), x.number === number]),
    ),
    schematic: piece,
    schematicFound: piece > 0,
    schematicPiece: (['none', 'first', 'second', 'third'] as const)[piece] ?? 'none',
    translocatorReady: piece > 0 && number === Math.max(...schematicAt),
  };
}

const EXAMPLES = MILESTONES.map((m) => milestoneEventFacts(m.number));

/** The writing layer's text for a milestone event. */
export const milestoneEventText = defineTextType({
  id: 'milestone-event',
  tier: 'event',
  delivery: 'short',
  maxLength: 500,
  facts: MilestoneEventFactsSchema,
  examples: EXAMPLES,
});

/** A.R.I.'s message for a milestone event: an intergalactic empire noting one Commander's step. */
export const ariMilestoneMessage = defineTextType({
  id: 'milestone-ari-message',
  tier: 'event',
  delivery: 'short',
  maxLength: 400,
  facts: MilestoneEventFactsSchema,
  examples: EXAMPLES,
});

/** The text subject for a Commander's event for milestone `number`, if their ID can be one. */
export function milestoneEventSubject(commanderId: string, number: number): string | null {
  const subject = `${commanderId}.milestone-${number}`;
  return TextSubjectIdSchema.safeParse(subject).success ? subject : null;
}

/** The milestone events a Commander hasn't closed yet, oldest first. */
export function milestoneEventQueue(
  state: GalaxyState,
  commanderId: string,
): readonly AwardedMilestone[] {
  const { awarded, closed } = milestonesOf(state, commanderId);
  return awarded.slice(closed);
}

/**
 * `close-milestone-event`: closes the first open milestone event, so the next one opens. It names
 * the milestone it closes, so two devices closing at once can't skip one. Closing is presentation,
 * so it adds nothing to the event log.
 */
export const closeMilestoneEvent = defineCommand(
  'close-milestone-event',
  { number: MilestoneNumberSchema },
  (state, { number }, { commanderId }) => {
    const [first] = milestoneEventQueue(state, commanderId);
    if (first === undefined) return reject('NOT_FOUND', 'No milestone event is open.');
    if (first.number !== number) {
      return reject(
        'CONFLICT',
        `The open milestone event is ${milestone(first.number as MilestoneNumber).name}, not milestone ${number}.`,
      );
    }
    const own = milestonesOf(state, commanderId);
    return {
      state: {
        ...state,
        milestones: { ...state.milestones, [commanderId]: { ...own, closed: own.closed + 1 } },
      },
      events: [],
    };
  },
);

/** The `milestoneEvents` view part: the open milestone events, the first shown now. */
export const MilestoneEventsPartSchema = z.strictObject({
  queue: z.array(
    z.strictObject({
      number: MilestoneNumberSchema,
      id: z.string(),
      name: z.string(),
      stage: z.enum(['vessel', 'home-system', 'sector', 'galactic']),
      at: RealTimestampSchema,
      /** What it unlocks, in registry order, with names to show. */
      unlocks: z.array(z.strictObject({ id: z.string(), name: z.string() })),
      /** The Translocator Schematic piece it unlocks (1–3), or null. */
      schematic: z.number().int().min(1).max(3).nullable(),
      translocatorReady: z.boolean(),
      /** The story beat it carries (E34), or null. */
      beat: z.string().nullable(),
      /** The slot IDs of its writing-layer text and A.R.I.'s message (inline texts). */
      text: z.string().nullable(),
      message: z.string().nullable(),
    }),
  ),
});
export type MilestoneEventsPart = z.infer<typeof MilestoneEventsPartSchema>;

/** Builds the `milestoneEvents` view part. */
export function milestoneEventsPart(state: GalaxyState, commanderId: string): MilestoneEventsPart {
  return {
    queue: milestoneEventQueue(state, commanderId).map(({ number, at }) => {
      const n = number as MilestoneNumber;
      const m = milestone(n);
      const facts = milestoneEventFacts(n);
      const subject = milestoneEventSubject(commanderId, n);
      return {
        number: n,
        id: m.id,
        name: m.name,
        stage: m.stage,
        at,
        unlocks: unlocksAt(n).map((id) => ({ id, name: unlockName(id) })),
        schematic: facts.schematicFound ? facts.schematic : null,
        translocatorReady: facts.translocatorReady,
        beat: storyBeat(n),
        text: subject === null ? null : textSlotId(textSlot(milestoneEventText.id, subject)),
        message: subject === null ? null : textSlotId(textSlot(ariMilestoneMessage.id, subject)),
      };
    }),
  };
}

export const MILESTONE_EVENTS_PART = viewPart(MilestoneEventsPartSchema, milestoneEventsPart);

/** Every open milestone event's two texts arrive inline with the view. */
export const milestoneEventTexts: InlineTexts = (state, commanderId) =>
  milestoneEventQueue(state, commanderId).flatMap(({ number }): TextRequest[] => {
    const n = number as MilestoneNumber;
    const subject = milestoneEventSubject(commanderId, n);
    if (subject === null) return [];
    const facts = milestoneEventFacts(n);
    return [
      textRequest(milestoneEventText, subject, facts),
      textRequest(ariMilestoneMessage, subject, facts),
    ];
  });
