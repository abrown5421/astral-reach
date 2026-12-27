// Versioned stored documents (0051, CLAUDE.md architecture rules 8–9). Everything saved records
// the schema version of its format and the generator version it was created with; format changes
// ship with a migration (./migrate.ts).

import { z } from 'zod';

/** The format version of a stored document: 1, 2, 3, ... */
export const SchemaVersionSchema = z.number().int().min(1);

/** The generator version a document was created with: 1, 2, 3, ... (pinning rules: generators/, AR-0006). */
export const GeneratorVersionSchema = z.number().int().min(1);
export type GeneratorVersion = z.infer<typeof GeneratorVersionSchema>;

/**
 * The template version a galaxy renders its text with: 1, 2, 3, ... Pinned at creation like the
 * generator version, so a template change never alters text players have already read (0093).
 */
export const TemplateVersionSchema = z.number().int().min(1);
export type TemplateVersion = z.infer<typeof TemplateVersionSchema>;

/** Fields every stored document has. Document types extend it, usually through {@link versionedSchema}. */
export const StoredDocumentBaseSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  generatorVersion: GeneratorVersionSchema,
});
export type StoredDocumentBase = z.infer<typeof StoredDocumentBaseSchema>;

/** The schema for version `version` of a document type: the base fields, with `schemaVersion` fixed, plus `shape`. */
export function versionedSchema<V extends number, Shape extends z.ZodRawShape>(
  version: V,
  shape: Shape,
) {
  return StoredDocumentBaseSchema.extend({ schemaVersion: z.literal(version) }).extend(shape);
}
