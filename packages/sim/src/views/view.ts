// Commander views (AR-0019; shared-galaxy rule 2). A Commander never sees the galaxy state, only a
// view built from registered parts: each system adds its slice deliberately. Anything no part adds
// is excluded, so private data can't leak by accident, and public changes are visible because a
// part includes them on purpose. Events are filtered the same way.

import { z } from 'zod';
import type { GameEvent } from '../commands/index.js';
import {
  CommanderViewEnvelopeSchema,
  GalaxyInfoPartSchema,
  ReportPartSchema,
  SelfPartSchema,
} from '../contract/view.js';
import { InterfacePartSchema } from '../contract/interface.js';
import type { GalaxyState } from '../galaxy/index.js';
import { milestoneInterface, unlocksPart, UnlocksPartSchema } from '../milestones/unlocks.js';
import { gameDateAt, RealTimestampSchema } from '../time/index.js';

/** One slice of a view: its schema and a pure function that builds it for a Commander. */
export interface ViewPart<Schema extends z.ZodType = z.ZodType> {
  readonly schema: Schema;
  readonly build: (state: GalaxyState, commanderId: string, now: number) => z.input<Schema>;
}

export function viewPart<Schema extends z.ZodType>(
  schema: Schema,
  build: (state: GalaxyState, commanderId: string, now: number) => z.input<Schema>,
): ViewPart<Schema> {
  return { schema, build };
}

type PartsShape = Readonly<Record<string, ViewPart>>;

/** A set of view parts and the strict schema of the views they produce. */
export interface ViewRegistry<Parts extends PartsShape = PartsShape> {
  readonly parts: Parts;
  readonly schema: z.ZodType<CommanderViewOf<Parts>>;
}

/** The view type for a set of parts, from their schemas. */
export type CommanderViewOf<Parts extends PartsShape> = z.output<
  typeof CommanderViewEnvelopeSchema
> & {
  readonly parts: { readonly [K in keyof Parts]: z.output<Parts[K]['schema']> };
};

/** Builds a view registry. The view schema is strict: only registered parts can appear. */
export function defineViewParts<const Parts extends PartsShape>(parts: Parts): ViewRegistry<Parts> {
  const shape: Record<string, z.ZodType> = {};
  for (const [name, part] of Object.entries(parts)) shape[name] = part.schema;
  const schema = CommanderViewEnvelopeSchema.extend({
    parts: z.strictObject(shape),
  }).strict() as unknown as z.ZodType<CommanderViewOf<Parts>>;
  return Object.freeze({ parts: Object.freeze({ ...parts }), schema });
}

/**
 * The parts every view has: galaxy information, the Commander's own identity, their interface
 * (stage and unlock keys) and unlocks from milestones, and the away report. Systems add more.
 */
export const BASE_VIEW_PARTS = {
  galaxy: viewPart(GalaxyInfoPartSchema, (state) => ({
    galaxyId: state.galaxyId,
    createdAt: state.createdAt,
    commanderCount: Object.keys(state.commanders).length,
  })),
  self: viewPart(SelfPartSchema, (state, commanderId) => {
    const self = state.commanders[commanderId];
    if (!self) throw new Error('not in galaxy');
    return {
      id: self.id,
      joinedAt: self.joinedAt,
      status: self.status,
      start: self.start ?? null,
    };
  }),
  // The interface stage and unlock keys the Commander's milestones give (AR-0113).
  interface: viewPart(InterfacePartSchema, (state, commanderId) =>
    milestoneInterface(state, commanderId),
  ),
  // Every unlock held, when it came, and the caps it sets (AR-0113), so the UI can show what's new.
  unlocks: viewPart(UnlocksPartSchema, unlocksPart),
  // What happened since the stored last visit (AR-0098). The read path builds the view before it
  // records this visit, so the report counts from the previous one.
  report: viewPart(ReportPartSchema, (state, commanderId) => {
    const since = state.commanders[commanderId]?.lastVisitAt ?? state.createdAt;
    const events = (state.eventLogs[commanderId] ?? []).filter((event) => event.at > since);
    return { since, events };
  }),
} as const;

export const VIEWS = defineViewParts(BASE_VIEW_PARTS);
export type CommanderView = CommanderViewOf<typeof BASE_VIEW_PARTS>;

/** Why a view could not be built. */
export interface ViewError {
  readonly code: 'NOT_IN_GALAXY' | 'INVALID_TIME' | 'INVALID_VIEW';
  readonly message: string;
  readonly issues?: readonly z.core.$ZodIssue[];
}

export type ViewResult<T> =
  { readonly ok: true; readonly view: T } | { readonly ok: false; readonly error: ViewError };

/** The view of the galaxy for one Commander at `now` (epoch ms, passed in). Pure. */
export function viewFor<Parts extends PartsShape>(
  state: GalaxyState,
  commanderId: string,
  now: number,
  registry: ViewRegistry<Parts>,
): ViewResult<CommanderViewOf<Parts>> {
  if (!RealTimestampSchema.safeParse(now).success || now < state.createdAt) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TIME',
        message: `now must be integer epoch ms at or after the galaxy start (got ${now}).`,
      },
    };
  }
  if (!Object.hasOwn(state.commanders, commanderId)) {
    return {
      ok: false,
      error: { code: 'NOT_IN_GALAXY', message: `Commander ${commanderId} is not in this galaxy.` },
    };
  }
  const parts: Record<string, unknown> = {};
  for (const [name, part] of Object.entries(registry.parts)) {
    parts[name] = part.build(state, commanderId, now);
  }
  const view = registry.schema.safeParse({
    galaxyId: state.galaxyId,
    commanderId,
    computedAt: now,
    gameDate: gameDateAt(state.createdAt, now),
    parts,
  });
  if (!view.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_VIEW',
        message: 'A view part produced data outside its schema.',
        issues: view.error.issues,
      },
    };
  }
  return { ok: true, view: view.data };
}

/**
 * Who may perceive an event of a given kind, beyond the Commander it concerns. Systems register
 * rules for kinds others can see (e.g. public changes); unlisted kinds stay private.
 */
export type EventVisibility = Readonly<
  Record<string, (event: GameEvent, viewerId: string, state: GalaxyState) => boolean>
>;

export function defineEventVisibility(
  rules: Record<string, EventVisibility[string]>,
): EventVisibility {
  return Object.freeze({ ...rules });
}

/**
 * The events a Commander may receive: those that concern them, plus those a registered rule
 * lets them perceive. Galaxy-wide events (no Commander) need a rule too.
 */
export function eventsFor(
  events: readonly GameEvent[],
  viewerId: string,
  state: GalaxyState,
  visibility: EventVisibility = {},
): GameEvent[] {
  return events.filter((event) => {
    if (event.commanderId === viewerId) return true;
    const rule = Object.hasOwn(visibility, event.kind) ? visibility[event.kind] : undefined;
    return rule ? rule(event, viewerId, state) : false;
  });
}
