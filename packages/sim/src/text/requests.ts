// Text requests (AR-0066): what a caller asks the API's text service to resolve. A request names the
// slot, its text type and the facts the template is written from; the service returns stored AI text
// when it exists and the template otherwise (0035, 0093).
//
// Views include short text inline: `InlineTexts` lists the short texts a Commander's view carries,
// built from the galaxy state like the view parts are. Parts refer to a text by its slot ID; the API
// resolves every inline text of a view in one batch and records the first reads (0093).

import type { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { textSlot, type TextSubjectId, type TextSlot } from './slots.js';
import type { TextType } from './types.js';

export interface TextRequest {
  readonly slot: TextSlot;
  readonly type: TextType;
  /** Checked against `type.facts` when the template renders. */
  readonly facts: unknown;
}

/** A request for `type`'s text about `subjectId`, with facts typed by the text type. */
export function textRequest<Facts extends z.ZodType>(
  type: TextType<Facts>,
  subjectId: TextSubjectId,
  facts: z.input<Facts>,
): TextRequest {
  return { slot: textSlot(type.id, subjectId), type: type as unknown as TextType, facts };
}

/** The short texts a Commander's view includes at `now`. Pure, like a view part. */
export type InlineTexts = (
  state: GalaxyState,
  commanderId: string,
  now: number,
) => readonly TextRequest[];

/** Combines inline text sources. Only short text may be inline; long text is fetched on open. */
export function defineInlineTexts(sources: readonly InlineTexts[]): InlineTexts {
  return (state, commanderId, now) => {
    const requests = sources.flatMap((source) => source(state, commanderId, now));
    for (const request of requests) {
      if (request.type.delivery !== 'short') {
        throw new Error(`${request.type.id} is long text: fetch it on open, not inline.`);
      }
    }
    return requests;
  };
}
