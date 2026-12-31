// Making, listing and copying artifacts (AR-0137; 0100 S6).

import type { GalaxyState } from '../galaxy/index.js';
import { nextId } from '../galaxy/index.js';
import type { ArtifactRegistry } from './registry.js';
import type { Artifact, ArtifactKind } from './schema.js';

/** An artifact by ID. */
export function artifactById(state: GalaxyState, id: string): Artifact | undefined {
  return state.artifacts[id];
}

/** A civilization's artifacts, oldest first. */
export function artifactsOf(state: GalaxyState, owner: string): Artifact[] {
  return Object.values(state.artifacts)
    .filter((a) => a.owner === owner)
    .sort((a, b) => a.createdAt - b.createdAt || idNumber(a.id) - idNumber(b.id));
}

const idNumber = (id: string): number => Number(id.slice(id.lastIndexOf('-') + 1));

function stored(state: GalaxyState, artifact: Artifact): GalaxyState {
  return { ...state, artifacts: { ...state.artifacts, [artifact.id]: artifact } };
}

/** Makes an artifact from its owner's work. Throws if the kind isn't registered or the payload doesn't fit it. */
export function makeArtifact(
  state: GalaxyState,
  registry: ArtifactRegistry,
  made: {
    readonly kind: ArtifactKind;
    readonly owner: string;
    readonly payload: unknown;
    /** What made it, e.g. `core-sample`. */
    readonly activity: string;
    readonly now: number;
  },
): { readonly state: GalaxyState; readonly artifact: Artifact } {
  const definition = registry.get(made.kind);
  if (definition === undefined) throw new Error(`No ${made.kind} artifacts yet.`);
  const payload = definition.payload.parse(made.payload);
  const { id, state: next } = nextId(state, 'artifact');
  const artifact: Artifact = {
    id,
    kind: made.kind,
    owner: made.owner,
    payload,
    createdAt: made.now,
    source: { type: 'made', activity: made.activity },
  };
  return { state: stored(next, artifact), artifact };
}

/**
 * Copies an artifact to another civilization (0100 S6: knowledge isn't lost by sharing). The
 * original stays with its owner; the copy is the receiver's, and the kind's `received` rule runs
 * (a Survey Chart merges into knowledge). Trade (E28) calls this.
 */
export function copyArtifact(
  state: GalaxyState,
  registry: ArtifactRegistry,
  artifactId: string,
  to: string,
  now: number,
): { readonly state: GalaxyState; readonly artifact: Artifact } {
  const original = artifactById(state, artifactId);
  if (original === undefined) throw new Error(`No artifact ${artifactId}.`);
  if (original.owner === to) throw new Error(`${artifactId} already belongs to ${to}.`);
  const definition = registry.get(original.kind);
  if (definition === undefined) throw new Error(`No ${original.kind} artifacts yet.`);
  const { id, state: next } = nextId(state, 'artifact');
  const copy: Artifact = {
    id,
    kind: original.kind,
    owner: to,
    // State is never mutated, so the copy can share the payload.
    payload: original.payload,
    createdAt: now,
    source: { type: 'copied', artifactId: original.id, from: original.owner },
  };
  const held = stored(next, copy);
  const applied =
    definition.received === undefined ? held : definition.received(held, to, copy.payload, now);
  return { state: applied, artifact: copy };
}
