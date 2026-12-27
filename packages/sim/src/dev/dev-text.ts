// The dev-only sample text type (AR-0064, AR-0066): long text about a Commander's dev notes, so the
// template engine and the text service have something real to render before features bring their
// own text types. Registered only with dev tools on, like the dev actions.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { defineTextType, defineTextTypeRegistry } from '../text/types.js';
import { devNotesOf } from './dev.js';

/** How many of the latest notes the sample quotes. */
export const DEV_SAMPLE_RECENT_NOTES = 3;

export const devSample = defineTextType({
  id: 'dev-sample',
  tier: 'description',
  delivery: 'long',
  maxLength: 1_200,
  facts: z.strictObject({
    /** The Commander's display name (player text). */
    commanderName: z.string().min(1).max(100),
    noteCount: z.number().int().min(0),
    /** The latest notes, newest last (player text). */
    recentNotes: z.array(z.string().min(1).max(200)).max(DEV_SAMPLE_RECENT_NOTES),
    commanderCount: z.number().int().min(1),
  }),
  playerText: { commanderName: 'display-name', recentNotes: 'dev-note' },
  examples: [
    { commanderName: 'Vale', noteCount: 0, recentNotes: [], commanderCount: 1 },
    {
      commanderName: 'Commander Ash',
      noteCount: 1,
      recentNotes: ['first light'],
      commanderCount: 2,
    },
    { commanderName: 'Iris Kess', noteCount: 12, recentNotes: ['a', 'b', 'c'], commanderCount: 25 },
    // The longest valid facts.
    {
      commanderName: 'W'.repeat(100),
      noteCount: 9_999_999,
      recentNotes: Array.from({ length: DEV_SAMPLE_RECENT_NOTES }, () => 'W'.repeat(200)),
      commanderCount: 25,
    },
  ],
});

/** Text types registered with dev tools on. */
export const DEV_TEXT_TYPES = defineTextTypeRegistry([devSample]);

/** The sample's facts for a Commander, from the galaxy state and their display name. */
export function devSampleFacts(
  state: GalaxyState,
  commanderId: string,
  commanderName: string,
): z.input<typeof devSample.facts> {
  const notes = devNotesOf(state, commanderId);
  return {
    commanderName,
    noteCount: notes.length,
    recentNotes: notes.slice(-DEV_SAMPLE_RECENT_NOTES),
    commanderCount: Object.keys(state.commanders).length,
  };
}
