// Naming bodies (AR-0141, 0054 8f and designations, 0100 S7). The first Commander to complete any
// survey level of a body earns the right to name it; the right is theirs alone and never passes on.
// Naming is optional and can be done any time after. A name is player text: it is cleaned, passes
// the name filter (AR-0034), and is stored as a public galaxy change on the body's entity, so every
// Commander sees it, always beside the catalog designation.
//
// A body held or inhabited by an Enclave already has a native name and can't be renamed: until
// contact it shows only its designation (native names text, AR-0089, and contact come later).
//
// Both records are changes on the body's entity (`bodyEntityPath`): `naming-right` when the first
// survey completes (the change's time is when the right was earned), `body-name` when it's named.

import { z } from 'zod';
import {
  changeKind,
  changesFor,
  defineChangeKinds,
  recordChange,
  type Change,
} from '../changes/index.js';
import { defineCommand, reject, type EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { PLAYER_TEXT_LIMITS, screenPlayerText } from '../moderation/index.js';
import { bodyEntityPath, galaxyOf, lifeOf, surveyedSystem } from './generation.js';

/** The longest body name, in characters, after cleaning. */
export const BODY_NAME_MAX_LENGTH = PLAYER_TEXT_LIMITS['body-name'];
/** The shortest body name, in characters, after cleaning. */
export const BODY_NAME_MIN_LENGTH = 2;

export const NamingRightDataSchema = z.strictObject({ commanderId: z.string().min(1) });
export const BodyNameDataSchema = z.strictObject({
  commanderId: z.string().min(1),
  name: z.string().min(1).max(BODY_NAME_MAX_LENGTH),
});

/** How a body's naming looks once its changes apply. */
interface BodyNaming {
  readonly rightHolder: string | null;
  readonly name: string | null;
}

/** The change kinds naming records. Each keeps the first record: a right or a name never moves. */
export const NAMING_CHANGE_KINDS = defineChangeKinds({
  'naming-right': changeKind(NamingRightDataSchema, (entity, { commanderId }) => {
    const current = entity as BodyNaming;
    return current.rightHolder === null ? { ...current, rightHolder: commanderId } : current;
  }),
  'body-name': changeKind(BodyNameDataSchema, (entity, { name }) => {
    const current = entity as BodyNaming;
    return current.name === null ? { ...current, name } : current;
  }),
});

/** Who may name a body and when they earned it, its name, and who named it. */
export interface BodyNamingState {
  /** The first Commander to complete a survey of the body, or null if no one has. */
  readonly rightHolder: string | null;
  /** When the right was earned (epoch ms), or null. */
  readonly rightEarnedAt: number | null;
  /** The body's given name, or null. */
  readonly name: string | null;
  readonly namedBy: string | null;
}

function first(changes: readonly Change[], kind: string): Change | undefined {
  return changes.find((c) => c.kind === kind);
}

/** A body's naming: a lookup in the change index, never generation. */
export function bodyNaming(state: GalaxyState, systemId: string, bodyId: string): BodyNamingState {
  const changes = changesFor(state, bodyEntityPath(systemId, bodyId));
  const right = first(changes, 'naming-right');
  const named = first(changes, 'body-name');
  const rightData = right === undefined ? undefined : NamingRightDataSchema.parse(right.data);
  const nameData = named === undefined ? undefined : BodyNameDataSchema.parse(named.data);
  return {
    rightHolder: rightData?.commanderId ?? null,
    rightEarnedAt: right?.at ?? null,
    name: nameData?.name ?? null,
    namedBy: nameData?.commanderId ?? null,
  };
}

/**
 * After a survey level completes: the first Commander to survey the body earns the naming right.
 * Anyone later changes nothing. Returns the state unchanged when the right is already held.
 */
export function grantNamingRight(
  state: GalaxyState,
  commanderId: string,
  place: { readonly systemId: string; readonly bodyId: string; readonly designation: string },
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  if (bodyNaming(state, place.systemId, place.bodyId).rightHolder !== null) {
    return { state, events: [] };
  }
  const recorded = recordChange(
    state,
    {
      entity: bodyEntityPath(place.systemId, place.bodyId),
      kind: 'naming-right',
      data: { commanderId },
    },
    now,
    NAMING_CHANGE_KINDS,
  );
  if (!recorded.ok) throw new Error(recorded.error.message);
  return {
    state: recorded.value.state,
    events: [
      {
        kind: 'naming-right-earned',
        data: { systemId: place.systemId, bodyId: place.bodyId, designation: place.designation },
      },
    ],
  };
}

/**
 * Whether an Enclave holds or inhabits the body, so it already has a native name (0054). Every
 * body in a system an Enclave holds counts, its home world included. Reads the galaxy's Enclave
 * placements, which are slow to work out, so only the naming command asks.
 */
export function hasNativeName(state: GalaxyState, systemId: string): boolean {
  return lifeOf(state)
    .placements()
    .some((p) => p.homeSystemId === systemId || p.systemIds.includes(systemId));
}

/** Whether the Commander may name the body now: they hold the right and it has no name yet. */
export function canName(naming: BodyNamingState, commanderId: string): boolean {
  return naming.rightHolder === commanderId && naming.name === null;
}

/** `name-body`: the naming right's holder gives a body its public name (0054 8f). */
export const nameBody = defineCommand(
  'name-body',
  {
    systemId: z.string().min(1),
    bodyId: z.string().min(1),
    // Bounded before cleaning; the real limits apply to the cleaned name.
    name: z.string().max(BODY_NAME_MAX_LENGTH * 4),
  },
  (state, { systemId, bodyId, name }, { commanderId, now }) => {
    const system = surveyedSystem(galaxyOf(state), systemId);
    const body = system?.bodies.find((b) => b.id === bodyId);
    if (system === undefined || body === undefined) {
      return reject('NOT_FOUND', `No body ${bodyId} in system ${systemId}.`);
    }
    const designation = system.designations.bodies.get(bodyId) ?? bodyId;
    const naming = bodyNaming(state, systemId, bodyId);
    if (naming.name !== null) {
      return reject('CONFLICT', `${designation} is already named ${naming.name}.`);
    }
    if (naming.rightHolder === null) {
      return reject(
        'NOT_ALLOWED',
        `No one has surveyed ${designation} yet: the first Commander to survey it may name it.`,
      );
    }
    if (naming.rightHolder !== commanderId) {
      return reject(
        'NOT_ALLOWED',
        `Another Commander surveyed ${designation} first: only they may name it.`,
      );
    }
    if (hasNativeName(state, systemId)) {
      return reject('NOT_ALLOWED', `${designation} already has a native name.`);
    }
    // Cleaning cuts text to the limit, so a name that is too long is refused before it's cut.
    if ([...name.trim().replace(/\s+/gu, ' ')].length > BODY_NAME_MAX_LENGTH) {
      return reject('VALIDATION', `A name can be at most ${BODY_NAME_MAX_LENGTH} characters.`);
    }
    const screened = screenPlayerText(name, 'body-name');
    if (!screened.ok) return reject('VALIDATION', screened.message);
    if ([...screened.text].length < BODY_NAME_MIN_LENGTH) {
      return reject('VALIDATION', `A name needs at least ${BODY_NAME_MIN_LENGTH} characters.`);
    }
    const recorded = recordChange(
      state,
      {
        entity: bodyEntityPath(systemId, bodyId),
        kind: 'body-name',
        data: { commanderId, name: screened.text },
      },
      now,
      NAMING_CHANGE_KINDS,
    );
    if (!recorded.ok) return reject('INVALID_CONTEXT', recorded.error.message);
    return {
      state: recorded.value.state,
      events: [
        { kind: 'body-named', data: { systemId, bodyId, designation, name: screened.text } },
      ],
    };
  },
);
