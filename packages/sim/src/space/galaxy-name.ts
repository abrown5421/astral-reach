// The galaxy's name (AR-0075, 0009): template text drawn from the galaxy's seed, so every galaxy
// has a stable name without storing one. AI may write a different one later (E33); nothing reads
// the name to make a decision.

import { z } from 'zod';
import type { Seed } from '../rng/index.js';
import { textRequest, type InlineTexts } from '../text/requests.js';
import { textSeed } from '../text/template.js';
import { textSlot, type TextSlot } from '../text/slots.js';
import { defineTextType } from '../text/types.js';

export const galaxyName = defineTextType({
  id: 'galaxy-name',
  tier: 'event',
  delivery: 'short',
  maxLength: 40,
  // Written from the seed alone: the template's picks are the name.
  facts: z.strictObject({}),
  examples: [{}],
});

/** The one text slot a galaxy's name lives in. */
export const GALAXY_NAME_SLOT: TextSlot = textSlot(galaxyName.id, 'galaxy');

/** Every Commander's view carries the galaxy's name inline. */
export const galaxyNameTexts: InlineTexts = () => [
  textRequest(galaxyName, GALAXY_NAME_SLOT.subjectId, {}),
];

/** The seed the galaxy's name is drawn from. */
export function galaxyNameSeed(galaxySeed: Seed): Seed {
  return textSeed(galaxySeed, GALAXY_NAME_SLOT);
}
