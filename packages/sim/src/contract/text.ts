// The API ↔ web contract for text (AR-0066). Short text arrives inline in the Commander view
// (`view.texts`, keyed by slot ID); long text is fetched on open from
// `GET /api/galaxies/:galaxyId/texts/:slot`.

import { z } from 'zod';
import { TextSlotIdSchema } from '../text/slots.js';
import { RealTimestampSchema } from '../time/index.js';

/** Where a text came from: the stored AI text, or the template (0035). */
export const TEXT_SOURCES = ['template', 'ai'] as const;
export const TextSourceSchema = z.enum(TEXT_SOURCES);
export type TextSource = z.infer<typeof TextSourceSchema>;

/** A resolved text as a view carries it. */
export const InlineTextSchema = z.strictObject({
  text: z.string(),
  source: TextSourceSchema,
});
export type InlineText = z.infer<typeof InlineTextSchema>;

/** A view's inline texts, keyed by slot ID. */
export const InlineTextsSchema = z.record(TextSlotIdSchema, InlineTextSchema);

/** `GET /api/galaxies/:galaxyId/texts/:slot`: one long text, and when it was first read. */
export const TextResponseSchema = z.strictObject({
  text: InlineTextSchema.extend({
    slot: TextSlotIdSchema,
    /** When the text was first delivered for display (0093); it never changes after. */
    firstReadAt: RealTimestampSchema,
  }).strict(),
});
export type TextResponse = z.infer<typeof TextResponseSchema>;
