// Text slots (AR-0063; 0035 AI-4, 0093): where a piece of text lives. A slot is the galaxy, the
// text type and the subject's stable ID (an Enclave, a species, a successor candidate, an event).
// Nothing about the viewer is in it, so every Commander in the galaxy resolves the same slot and
// reads the same words.

import { z } from 'zod';
import { GalaxyIdSchema } from '../galaxy/state.js';
import { TextTypeIdSchema, type TextTypeId } from './types.js';

/**
 * The stable ID of what the text is about, as its feature names it (e.g. `enclave-3`). Letters,
 * digits, `.`, `_` and `-`: one URL path segment, with no `:` so a slot ID splits cleanly.
 */
export const TextSubjectIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/, 'Letters, digits, ".", "_" and "-" (up to 128).');
export type TextSubjectId = z.infer<typeof TextSubjectIdSchema>;

/** A text slot within a galaxy. */
export const TextSlotSchema = z.strictObject({
  textType: TextTypeIdSchema,
  subjectId: TextSubjectIdSchema,
});
export type TextSlot = z.infer<typeof TextSlotSchema>;

/** A text slot anywhere: the galaxy and the slot within it. */
export const TextSlotKeySchema = TextSlotSchema.extend({ galaxyId: GalaxyIdSchema });
export type TextSlotKey = z.infer<typeof TextSlotKeySchema>;

/** A slot as one string, `<text type>:<subject ID>`, e.g. `enclave-profile:enclave-3` (URLs, keys). */
export const TextSlotIdSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9]*(-[a-z0-9]+)*:[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/,
    'A text slot ID is "<text type>:<subject ID>".',
  );
export type TextSlotId = z.infer<typeof TextSlotIdSchema>;

/** The slot for a text type and subject. */
export function textSlot(textType: TextTypeId, subjectId: TextSubjectId): TextSlot {
  return TextSlotSchema.parse({ textType, subjectId });
}

/** A slot's string ID. */
export function textSlotId(slot: TextSlot): TextSlotId {
  return `${slot.textType}:${slot.subjectId}`;
}

/** The slot a string ID names, or null if it isn't one. */
export function parseTextSlotId(id: string): TextSlot | null {
  if (!TextSlotIdSchema.safeParse(id).success) return null;
  const split = id.indexOf(':');
  return { textType: id.slice(0, split), subjectId: id.slice(split + 1) };
}
