// Long text sources (AR-0066): how the API builds the facts for each long text type a player can
// open with `GET /api/galaxies/:galaxyId/texts/:slot`. Facts come from the galaxy state (the seed
// decides, 0035) plus what only the API holds, such as display names. A source answers undefined
// when the slot's subject doesn't exist, which is a 404.
//
// Features register their long text types here as they arrive. The dev sample (AR-0064) is
// registered only with dev tools on, like the rest of the dev system.

import {
  devSample,
  devSampleFacts,
  galaxyHistoryEntry,
  galaxyHistoryEntryFacts,
  headBio,
  headBioFacts,
  type GalaxyState,
  type TextType,
  type TextTypeId,
} from '@astral-reach/sim';

export interface LongTextContext {
  readonly state: GalaxyState;
  readonly subjectId: string;
  /** The display name of a Commander's owner, or null if there's none to show. */
  readonly displayNameOf: (commanderId: string) => Promise<string | null>;
}

export interface LongTextSource {
  readonly type: TextType;
  /** The text's facts, or undefined if the subject doesn't exist. */
  readonly facts: (context: LongTextContext) => Promise<unknown>;
}

/** What the dev sample calls a Commander nobody owns (or one acting through the dev header). */
export const UNNAMED_COMMANDER = 'An unnamed Commander';

const DEV_SAMPLE: LongTextSource = {
  type: devSample as unknown as TextType,
  facts: async ({ state, subjectId, displayNameOf }) => {
    if (!Object.hasOwn(state.commanders, subjectId)) return undefined;
    const name = (await displayNameOf(subjectId)) ?? UNNAMED_COMMANDER;
    return devSampleFacts(state, subjectId, name);
  },
};

/** A Department Head's or crew candidate's bio (AR-0106): the subject is their head ID. */
const HEAD_BIO: LongTextSource = {
  type: headBio as unknown as TextType,
  facts: async ({ state, subjectId }) => headBioFacts(state, subjectId),
};

/**
 * One entry of the galaxy's history (AR-0128): the subject is its entry ID; it names the
 * Commander by their owner's display name.
 */
const GALAXY_HISTORY_ENTRY: LongTextSource = {
  type: galaxyHistoryEntry as unknown as TextType,
  facts: async ({ state, subjectId, displayNameOf }) => {
    const entry = state.history.find((e) => e.id === subjectId);
    if (entry === undefined) return undefined;
    const name = (await displayNameOf(entry.commanderId)) ?? UNNAMED_COMMANDER;
    return galaxyHistoryEntryFacts(state, subjectId, name);
  },
};

export type LongTextSources = ReadonlyMap<TextTypeId, LongTextSource>;

/** The long text a player can open; with dev tools on, the dev sample too. */
export function longTextSourcesFor(dev: boolean): LongTextSources {
  const sources: LongTextSource[] = [HEAD_BIO, GALAXY_HISTORY_ENTRY, ...(dev ? [DEV_SAMPLE] : [])];
  for (const source of sources) {
    if (source.type.delivery !== 'long') {
      throw new Error(`${source.type.id} is short text: views carry it inline.`);
    }
  }
  return new Map(sources.map((source) => [source.type.id, source]));
}
