// The artifact kind registry (AR-0137): each kind declares its payload schema, how it reads in a
// list, and what receiving a copy does beyond holding it (a Survey Chart merges into knowledge,
// AR-0140). Kinds are added by their epics.

import type { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import type { ArtifactKind } from './schema.js';

export interface ArtifactKindDefinition<Payload = unknown> {
  readonly kind: ArtifactKind;
  /** The payload schema: the same object as the kind's entry in `ARTIFACT_PAYLOADS`. */
  readonly payload: z.ZodType<Payload>;
  /** How the artifact reads in a list, e.g. "Survey Chart: PMG-5228 k". */
  readonly title: (payload: Payload) => string;
  /** What receiving a copy does beyond holding it. None by default. */
  readonly received?: (
    state: GalaxyState,
    owner: string,
    payload: Payload,
    now: number,
  ) => GalaxyState;
}

/** Declares a kind, keeping its payload type for `title` and `received`. */
export function artifactKind<Payload>(
  definition: ArtifactKindDefinition<Payload>,
): ArtifactKindDefinition {
  return definition as unknown as ArtifactKindDefinition;
}

export interface ArtifactRegistry {
  readonly get: (kind: ArtifactKind) => ArtifactKindDefinition | undefined;
  readonly kinds: readonly ArtifactKind[];
}

/** A registry of artifact kinds; each kind at most once. */
export function createArtifactRegistry(
  definitions: readonly ArtifactKindDefinition[],
): ArtifactRegistry {
  const byKind = new Map<ArtifactKind, ArtifactKindDefinition>();
  for (const d of definitions) {
    if (byKind.has(d.kind)) throw new Error(`Artifact kind ${d.kind} is registered twice.`);
    byKind.set(d.kind, d);
  }
  return { get: (kind) => byKind.get(kind), kinds: [...byKind.keys()] };
}

/** The game's artifact kinds. Survey Charts and Signature Profiles arrive with AR-0140. */
export const ARTIFACT_REGISTRY = createArtifactRegistry([]);
