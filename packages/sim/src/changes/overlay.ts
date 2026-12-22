// The change overlay (0004, CLAUDE.md architecture rule 6). Generated content is never stored:
// an entity's current view is its generated base with the stored changes for that entity applied
// in sequence order. Changes are indexed by entity path in GalaxyState.changes.
//
// Change kinds are registered by the systems that need them (`defineChangeKinds`): each kind has
// a Zod schema for its data and a pure `apply` that returns the new entity.

import { z } from 'zod';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { ChangeSchema, EntityPathSchema, type Change, type EntityPath } from './schema.js';

/** One kind of change: its data schema and how it changes an entity. `apply` must be pure. */
export interface ChangeKind<Data extends z.ZodType = z.ZodType> {
  readonly data: Data;
  readonly apply: (entity: unknown, data: z.output<Data>) => unknown;
}

/** The registered change kinds, by name. */
export type ChangeKinds = Readonly<Record<string, ChangeKind>>;

/** Declares one change kind with typed data. */
export function changeKind<Data extends z.ZodType>(
  data: Data,
  apply: (entity: unknown, data: z.output<Data>) => unknown,
): ChangeKind {
  return { data, apply: apply as ChangeKind['apply'] };
}

/** Freezes a set of change kinds. Later tickets register their kinds this way. */
export function defineChangeKinds(kinds: Record<string, ChangeKind>): ChangeKinds {
  return Object.freeze({ ...kinds });
}

/** Why a change could not be recorded or applied. */
export interface ChangeError {
  readonly code: 'UNKNOWN_KIND' | 'INVALID_DATA' | 'INVALID_ENTITY' | 'APPLY_FAILED';
  readonly message: string;
  readonly changeId?: string;
  readonly issues?: readonly z.core.$ZodIssue[];
}

export type ChangeResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: ChangeError };

const clone = <T>(value: T): T =>
  value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);

function checkData(
  kinds: ChangeKinds,
  kind: string,
  data: unknown,
  changeId?: string,
): ChangeResult<unknown> {
  const definition = Object.hasOwn(kinds, kind) ? kinds[kind] : undefined;
  if (!definition) {
    return {
      ok: false,
      error: {
        code: 'UNKNOWN_KIND',
        message: `Unknown change kind "${kind}".`,
        ...(changeId ? { changeId } : {}),
      },
    };
  }
  const parsed = definition.data.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_DATA',
        message: `Invalid data for change kind "${kind}".`,
        issues: parsed.error.issues,
        ...(changeId ? { changeId } : {}),
      },
    };
  }
  return { ok: true, value: parsed.data };
}

/**
 * Applies the changes for `entity` to its generated `base`, in sequence order, and returns the
 * current view. Changes for other entities are ignored. The base is never mutated: each step
 * works on a copy (entities are plain JSON data).
 */
export function applyChanges<T>(
  base: T,
  entity: EntityPath,
  changes: readonly Change[],
  kinds: ChangeKinds,
): ChangeResult<T> {
  const relevant = changes
    .filter((c) => c.entity === entity)
    .sort((a, b) => a.sequence - b.sequence);
  let current: unknown = clone(base);
  for (const change of relevant) {
    const data = checkData(kinds, change.kind, change.data, change.id);
    if (!data.ok) return data;
    try {
      current = (kinds[change.kind] as ChangeKind).apply(clone(current), data.value);
    } catch (error) {
      return {
        ok: false,
        error: {
          code: 'APPLY_FAILED',
          changeId: change.id,
          message: `Change ${change.id} (${change.kind}) failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      };
    }
  }
  return { ok: true, value: current as T };
}

/** The stored changes for one entity, in sequence order (an index lookup, not a scan). */
export function changesFor(state: GalaxyState, entity: EntityPath): readonly Change[] {
  return Object.hasOwn(state.changes, entity) ? (state.changes[entity] ?? []) : [];
}

/** The current view of an entity: its generated base with its stored changes applied. */
export function viewEntity<T>(
  state: GalaxyState,
  entity: EntityPath,
  base: T,
  kinds: ChangeKinds,
): ChangeResult<T> {
  return applyChanges(base, entity, changesFor(state, entity), kinds);
}

/**
 * Records a change in the galaxy state and returns the new state and the change. The kind and
 * data are validated first. `now` (epoch ms) is passed in. The input state is not changed.
 */
export function recordChange(
  state: GalaxyState,
  change: { readonly entity: string; readonly kind: string; readonly data: unknown },
  now: number,
  kinds: ChangeKinds,
): ChangeResult<{ readonly state: GalaxyState; readonly change: Change }> {
  const entity = EntityPathSchema.safeParse(change.entity);
  if (!entity.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_ENTITY',
        message: `"${change.entity}" is not an entity path.`,
        issues: entity.error.issues,
      },
    };
  }
  const data = checkData(kinds, change.kind, change.data);
  if (!data.ok) return data;
  const sequence = state.sequence;
  const next = nextId(state, 'change');
  const record = ChangeSchema.parse({
    id: next.id,
    entity: entity.data,
    kind: change.kind,
    data: clone(data.value),
    sequence,
    at: now,
  });
  const existing = changesFor(state, entity.data);
  return {
    ok: true,
    value: {
      state: { ...next.state, changes: { ...state.changes, [entity.data]: [...existing, record] } },
      change: record,
    },
  };
}
