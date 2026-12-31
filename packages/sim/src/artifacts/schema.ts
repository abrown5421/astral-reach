// Artifacts (AR-0137; 0100 S6, 0067 P2, 0078): saved, tradeable knowledge. Each solved puzzle
// becomes one, reused across holdings. An artifact belongs to a civilization: its owner is the
// Commander ID, which names the civilization's line of command and stays the same through every
// succession. Transfers copy: knowledge isn't lost by sharing.
//
// Payloads are small (choices and results, never generated content) and each kind declares its
// payload schema in `payloads.ts`, so stored artifacts are checked per kind when read.

import { z } from 'zod';
import { CommanderIdSchema } from '../galaxy/ids.js';
import { RealTimestampSchema } from '../time/index.js';
import { ARTIFACT_PAYLOADS } from './payloads.js';

/** Every kind of artifact (glossary). Each kind's epic declares its payload and behavior. */
export const ARTIFACT_KINDS = [
  'survey-chart',
  'signature-profile',
  'process',
  'route',
  'genome-design',
  'ship-design',
  'pathogen-profile',
  'treatment-protocol',
] as const;
export const ArtifactKindSchema = z.enum(ARTIFACT_KINDS);
export type ArtifactKind = z.infer<typeof ArtifactKindSchema>;

export const ArtifactIdSchema = z.string().regex(/^artifact-\d+$/);
export type ArtifactId = z.infer<typeof ArtifactIdSchema>;

/** Where an artifact came from: made by its owner's work, or copied from another's. */
export const ArtifactSourceSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('made'),
    /** What made it, e.g. `scan-puzzle` or `core-sample`. */
    activity: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal('copied'),
    /** The artifact it was copied from. */
    artifactId: ArtifactIdSchema,
    /** Who it was copied from. */
    from: CommanderIdSchema,
  }),
]);
export type ArtifactSource = z.infer<typeof ArtifactSourceSchema>;

export const ArtifactSchema = z
  .strictObject({
    id: ArtifactIdSchema,
    kind: ArtifactKindSchema,
    /** The civilization that holds it, by its Commander ID (unchanged by succession). */
    owner: CommanderIdSchema,
    /** Kind-specific; checked against the kind's payload schema. */
    payload: z.unknown(),
    createdAt: RealTimestampSchema,
    source: ArtifactSourceSchema,
  })
  .superRefine((artifact, ctx) => {
    const schema = ARTIFACT_PAYLOADS[artifact.kind];
    if (schema === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['kind'],
        message: `No ${artifact.kind} artifacts yet.`,
      });
      return;
    }
    const parsed = schema.safeParse(artifact.payload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ code: 'custom', path: ['payload', ...issue.path], message: issue.message });
      }
    }
  });
export type Artifact = z.infer<typeof ArtifactSchema>;
