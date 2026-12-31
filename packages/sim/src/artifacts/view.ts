// The `artifacts` view part (AR-0137): the civilization's artifacts, oldest first.

import { z } from 'zod';
import { viewPart } from '../views/index.js';
import { artifactsOf } from './artifacts.js';
import type { ArtifactRegistry } from './registry.js';
import { ArtifactIdSchema, ArtifactKindSchema, ArtifactSourceSchema } from './schema.js';
import { RealTimestampSchema } from '../time/index.js';

export const ArtifactViewSchema = z.strictObject({
  id: ArtifactIdSchema,
  kind: ArtifactKindSchema,
  /** How it reads in a list, e.g. "Survey Chart: PMG-5228 k". */
  title: z.string(),
  createdAt: RealTimestampSchema,
  source: ArtifactSourceSchema,
  payload: z.unknown(),
});
export type ArtifactView = z.infer<typeof ArtifactViewSchema>;

export const ArtifactsPartSchema = z.array(ArtifactViewSchema);
export type ArtifactsPart = z.infer<typeof ArtifactsPartSchema>;

/** Builds the `artifacts` part for a Commander. */
export function artifactsPart(
  state: Parameters<typeof artifactsOf>[0],
  commanderId: string,
  registry: ArtifactRegistry,
): ArtifactsPart {
  return artifactsOf(state, commanderId).map((a) => ({
    id: a.id,
    kind: a.kind,
    title: registry.get(a.kind)?.title(a.payload) ?? a.kind,
    createdAt: a.createdAt,
    source: a.source,
    payload: a.payload,
  }));
}

/** The `artifacts` view part. */
export function artifactsViewPart(registry: ArtifactRegistry) {
  return viewPart(ArtifactsPartSchema, (state, commanderId) =>
    artifactsPart(state, commanderId, registry),
  );
}
