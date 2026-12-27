// The AI writer hook (AR-0066; 0035, 0083). The text service hands it every text it resolved that
// isn't AI-written yet, so it can start AI work or collect finished work (E33 brings the real one,
// with Message Batches, caps and the fallback tiers). The default does nothing.
//
// The hook never decides what a response shows: whatever it does, the service answers with the
// template, and a hook that throws is logged and ignored (a failure never blocks a response). AI is
// off in local and test unless AI_TEXT turns it on (0083 65f).

import type { TextRecord, TextSlotId, TextType } from '@astral-reach/sim';

/** A resolved text that isn't AI-written yet. */
export interface AiTextCandidate {
  readonly galaxyId: string;
  readonly slot: TextSlotId;
  readonly type: TextType;
  /** The checked facts the template was written from: the AI writes from the same facts. */
  readonly facts: unknown;
  /** The slot's stored record before this request, or null if it had none. */
  readonly record: TextRecord | null;
  /** The template text the response shows meanwhile. */
  readonly templateText: string;
}

export interface AiTextWriter {
  /** Called once per resolve with every candidate (never empty), at server time `now`. */
  consider(candidates: readonly AiTextCandidate[], now: number): Promise<void>;
}

/** The default writer: no AI work. */
export const NO_AI_WRITER: AiTextWriter = {
  consider: () => Promise.resolve(),
};
