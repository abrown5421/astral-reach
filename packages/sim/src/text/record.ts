// The stored text record (AR-0063; 0093, 0083 65b): what the `texts` collection keeps for a slot.
// Template text is never stored: it's rebuilt on demand from facts, the subject's seed and the
// galaxy's pinned template version. A record holds only what can't be rebuilt:
// - `template`: the slot has been read as template text, and no AI work has started. Only the
//   first read is recorded, so AI never later rewrites text a player has already seen (0083 65b).
// - `waiting-for-ai`: AI work has started (E33); the template shows meanwhile.
// - `ai`: the AI text, with the model and prompt version that wrote it.

import { z } from 'zod';
import { GalaxyIdSchema } from '../galaxy/state.js';
import { defineDocumentType, TemplateVersionSchema, versionedSchema } from '../storage/index.js';
import { RealTimestampSchema } from '../time/index.js';
import { TextSlotIdSchema } from './slots.js';

/** Longest AI text any record may hold; each text type's own limit is lower. */
export const MAX_STORED_TEXT_LENGTH = 20_000;

export const TEXT_STATUSES = ['template', 'waiting-for-ai', 'ai'] as const;
export const TextStatusSchema = z.enum(TEXT_STATUSES);
export type TextStatus = z.infer<typeof TextStatusSchema>;

/** The AI model that wrote (or is writing) a text, e.g. `claude-opus-5-5`. */
export const TextModelSchema = z.string().regex(/^[a-z0-9][a-z0-9.-]{0,63}$/);
/** The version of the prompt a text was written with, per text type. */
export const PromptVersionSchema = z.number().int().min(1);

const common = {
  galaxyId: GalaxyIdSchema,
  slot: TextSlotIdSchema,
  /** The galaxy's template version when the record was made. */
  templateVersion: TemplateVersionSchema,
  createdAt: RealTimestampSchema,
  /** When the text was first delivered for display (0093), or null if it hasn't been yet. */
  firstReadAt: RealTimestampSchema.nullable(),
};

const TemplateTextRecordV1Schema = versionedSchema(1, {
  ...common,
  status: z.literal('template'),
});

const WaitingTextRecordV1Schema = versionedSchema(1, {
  ...common,
  status: z.literal('waiting-for-ai'),
  model: TextModelSchema,
  promptVersion: PromptVersionSchema,
  requestedAt: RealTimestampSchema,
});

const AiTextRecordV1Schema = versionedSchema(1, {
  ...common,
  status: z.literal('ai'),
  model: TextModelSchema,
  promptVersion: PromptVersionSchema,
  requestedAt: RealTimestampSchema,
  writtenAt: RealTimestampSchema,
  text: z.string().min(1).max(MAX_STORED_TEXT_LENGTH),
});

/** Version 1 of a stored text record. */
export const TextRecordV1Schema = z.discriminatedUnion('status', [
  TemplateTextRecordV1Schema.strict(),
  WaitingTextRecordV1Schema.strict(),
  AiTextRecordV1Schema.strict(),
]);

/** The current text record schema. */
export const TextRecordSchema = TextRecordV1Schema;
export type TextRecord = z.infer<typeof TextRecordSchema>;

/** The text record document type and its migrations. */
export const TEXT_DOCUMENT = defineDocumentType({
  name: 'text',
  currentVersion: 1,
  current: TextRecordSchema,
  versions: { 1: TextRecordV1Schema },
  migrations: {},
});
