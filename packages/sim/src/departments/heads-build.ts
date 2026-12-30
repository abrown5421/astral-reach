// Department Heads' seeded facts (AR-0106; 0055 46c, 0097 D3): a head's trait, when and how they
// leave (retire or die, likelier with age), and the three crew candidates a vacancy offers.
//
// Pure builders on a random source per head, with no galaxy import, so the starting part, the
// departure timer and the galaxy document's migration (galaxy/document.ts) all roll the same facts
// for the same head. Each head has its own stream (`head` / its ID) with a child per purpose.

import type { Rng } from '../rng/index.js';
import { gameMonths, gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { gameYearsBetween } from './access.js';
import {
  DEPARTMENT_IDS,
  HEAD_CANDIDATE_COUNT,
  HEAD_TRAIT_IDS,
  type CommanderDepartments,
  type CommanderDepartmentsV1,
  type Department,
  type DepartmentHead,
  type DepartmentId,
  type HeadCandidate,
} from './schema.js';

/** What a head's random streams are for. */
export type HeadStreamPurpose = 'trait' | 'departure' | 'candidates';

/** A head's random stream for one purpose. */
export type HeadRng = (headId: string, purpose: HeadStreamPurpose) => Rng;

/** How a head leaves. */
export type HeadDepartureCause = 'retired' | 'died';

/** When and how a head leaves their department. */
export interface HeadDeparture {
  readonly at: number;
  readonly cause: HeadDepartureCause;
}

/** A new head's or candidate's trait. */
export function rollTrait(rng: Rng): (typeof HEAD_TRAIT_IDS)[number] {
  return rng.pick(HEAD_TRAIT_IDS);
}

/** The odds a head of `age` dies within the game year (Q118). */
export function deathOdds(age: number): number {
  const { atAge, perYear, doublingYears } = tuning.departments.headDeathOdds.value;
  return Math.min(1, perYear * 2 ** ((age - atAge) / doublingYears));
}

/** The odds a head of `age` retires within the game year (Q118); certain from `byAge`. */
export function retirementOdds(age: number): number {
  const { fromAge, perYear, risePerYear, byAge } = tuning.departments.headRetirement.value;
  if (age >= byAge) return 1;
  if (age < fromAge) return 0;
  return Math.min(1, perYear + risePerYear * (age - fromAge));
}

/**
 * When a head appointed at `from` leaves, and why: one roll for each game year of service, death
 * first, then retirement, at a seeded moment within the year it happens. Rolled once at
 * appointment, so catching up over any gap resolves it the same way.
 */
export function rollDeparture(rng: Rng, bornAt: number, from: number): HeadDeparture {
  const startAge = gameYearsBetween(bornAt, from);
  const yearMs = toRealMs(gameYears(1));
  for (let year = 0; ; year++) {
    const age = startAge + year;
    const death = deathOdds(age);
    const retirement = retirementOdds(age);
    const roll = rng.nextFloat();
    const cause: HeadDepartureCause | null =
      roll < death ? 'died' : retirement >= 1 || roll < death + retirement ? 'retired' : null;
    if (cause !== null) {
      return { at: from + year * yearMs + rng.nextInt(0, yearMs - 1), cause };
    }
  }
}

/** Three crew candidates for a vacancy at `now`, with three different traits (0055 46c). */
export function rollCandidates(rng: Rng, now: number, nextHeadId: () => string): HeadCandidate[] {
  const [youngest, oldest] = tuning.departments.headCandidateAge.value;
  return rng
    .shuffle(HEAD_TRAIT_IDS)
    .slice(0, HEAD_CANDIDATE_COUNT)
    .map((trait) => {
      const ageMonths = rng.nextInt(Math.round(youngest * 12), Math.round(oldest * 12));
      return {
        id: nextHeadId(),
        trait,
        bornAt: now - toRealMs(gameMonths(ageMonths)),
        introducedAt: now,
      };
    });
}

/**
 * Departments from before head traits (galaxy schema 7 and 8, and the starting builder) with every
 * head given their seeded trait and no candidates. A head was introduced when appointed.
 */
export function withHeadTraits(
  departments: CommanderDepartmentsV1,
  rngFor: HeadRng,
): CommanderDepartments {
  const upgraded = {} as Record<DepartmentId, Department>;
  for (const id of DEPARTMENT_IDS) {
    const { head, ...rest } = departments[id];
    upgraded[id] = {
      ...rest,
      head:
        head === null
          ? null
          : { ...head, trait: rollTrait(rngFor(head.id, 'trait')), introducedAt: head.appointedAt },
      candidates: [],
    };
  }
  return upgraded;
}

/** The kind of the timer that ends a head's service. */
export const HEAD_DEPARTURE_TIMER = 'head-departure';

/** A head-departure timer's payload. */
export interface HeadDeparturePayload {
  readonly department: DepartmentId;
  readonly headId: string;
  readonly cause: HeadDepartureCause;
}

/** Every head in a Commander's departments, in department order. */
export function headsOf(
  departments: CommanderDepartments,
): { readonly department: DepartmentId; readonly head: DepartmentHead }[] {
  return DEPARTMENT_IDS.flatMap((department) => {
    const head = departments[department].head;
    return head === null ? [] : [{ department, head }];
  });
}
