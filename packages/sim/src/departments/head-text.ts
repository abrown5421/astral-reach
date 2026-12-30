// The head bio (AR-0106; 0035, 0093): a Department Head's or crew candidate's description, written
// by template from seeded facts (templates/v4.ts), with AI later (E33). Every claim comes from a
// fact: their department, their trait and its benefit and drawback, their age when first named, and
// whether they were one of the expedition's founding officers or came up through the crew. Nothing
// in it changes once written (their age is the age they were named at), so one bio per head serves
// every Commander for good.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { defineTextType } from '../text/types.js';
import { gameYearsBetween } from './access.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  HEAD_TRAIT_IDS,
  type DepartmentId,
  type HeadCandidate,
  type HeadTraitId,
} from './schema.js';
import { HEAD_AXIS_TEXT, HEAD_TRAITS } from './traits.js';

const phrase = z.string().min(1).max(24);
const traitFlags = z.strictObject(
  Object.fromEntries(HEAD_TRAIT_IDS.map((id) => [id, z.boolean()])) as Record<
    HeadTraitId,
    z.ZodBoolean
  >,
);
const traitOf = (on: HeadTraitId) =>
  Object.fromEntries(HEAD_TRAIT_IDS.map((id) => [id, id === on])) as Record<HeadTraitId, boolean>;

export const headBio = defineTextType({
  id: 'head-bio',
  tier: 'description',
  delivery: 'long',
  maxLength: 1_200,
  facts: z.strictObject({
    departmentName: phrase,
    traitName: phrase,
    trait: traitFlags,
    benefit: phrase,
    drawback: phrase,
    /** Whole game years when first named. */
    age: z.number().int().min(0).max(150),
    /** One of the expedition's founding officers (a starting head), not a crew candidate. */
    founding: z.boolean(),
  }),
  examples: [
    ...HEAD_TRAIT_IDS.map((trait, i) => ({
      departmentName: DEPARTMENT_NAMES[DEPARTMENT_IDS[i] ?? 'science'],
      traitName: HEAD_TRAITS[trait].name,
      trait: traitOf(trait),
      benefit: HEAD_AXIS_TEXT[HEAD_TRAITS[trait].benefit].benefit,
      drawback: HEAD_AXIS_TEXT[HEAD_TRAITS[trait].drawback].drawback,
      age: [52, 31, 47, 38, 60, 29][i] ?? 40,
      founding: i % 2 === 0,
    })),
    {
      departmentName: 'D'.repeat(24),
      traitName: 'T'.repeat(24),
      trait: traitOf('conventional'),
      benefit: 'B'.repeat(24),
      drawback: 'W'.repeat(24),
      age: 150,
      founding: true,
    },
  ],
});
export type HeadBioFacts = z.infer<typeof headBio.facts>;

/** Where a head or candidate is: whose departments, which one, and whether they lead it. */
function findHead(
  state: GalaxyState,
  headId: string,
):
  | {
      readonly commanderId: string;
      readonly department: DepartmentId;
      readonly person: HeadCandidate;
    }
  | undefined {
  for (const [commanderId, own] of Object.entries(state.departments)) {
    for (const department of DEPARTMENT_IDS) {
      const { head, candidates } = own[department];
      const person = head?.id === headId ? head : candidates.find((c) => c.id === headId);
      if (person !== undefined) return { commanderId, department, person };
    }
  }
  return undefined;
}

/** A head's or candidate's bio facts, or undefined if nobody in the galaxy has that ID now. */
export function headBioFacts(state: GalaxyState, headId: string): HeadBioFacts | undefined {
  const found = findHead(state, headId);
  if (found === undefined) return undefined;
  const { commanderId, department, person } = found;
  const trait = HEAD_TRAITS[person.trait];
  const joinedAt = state.commanders[commanderId]?.joinedAt;
  return {
    departmentName: DEPARTMENT_NAMES[department],
    traitName: trait.name,
    trait: traitOf(person.trait),
    benefit: HEAD_AXIS_TEXT[trait.benefit].benefit,
    drawback: HEAD_AXIS_TEXT[trait.drawback].drawback,
    age: Math.min(150, gameYearsBetween(person.bornAt, person.introducedAt)),
    // Starting heads are named when the Commander joins; candidates only ever after.
    founding: person.introducedAt === joinedAt,
  };
}
