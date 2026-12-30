// How a milestone criterion reads in the panel (AR-0116), in glossary terms: what it measures, and
// the Commander's progress toward it. The numbers come from the sim's `milestones` view part.
import type { CriterionProgress, FavorTier } from '@astral-reach/sim';
import { formatNumber } from '../widgets';

const FLAGS: Readonly<Record<string, string>> = {
  started: 'The expedition has started',
  arrivalSystemMapped: 'Arrival system mapped',
  homeWorldFounded: 'Home world founded',
  firstWaveAwake: 'First wave awake',
  firstHarvest: 'First harvest',
};

const COUNTS: Readonly<Record<string, string>> = {
  population: 'Population',
  holdings: 'Holdings',
  systemsWithHoldings: 'Systems with holdings',
  sectorsWithHoldings: 'Sectors with holdings',
  systemsInBestSector: 'Systems with holdings in one sector',
  farthestHoldingLy: 'Farthest holding from the capital (light-years)',
  structuresWeighted: 'Structures (a Mark II counts 2, a Mark III 3)',
  influencePartners: 'Influence Partners',
};

const tierName = (tier: FavorTier) => tier.charAt(0).toUpperCase() + tier.slice(1);

/** What a criterion measures, as a short label. */
export function criterionLabel({ criterion }: CriterionProgress): string {
  switch (criterion.measure) {
    case 'homeWorldStructures':
      return criterion.minMark <= 1
        ? 'Structures on the home world'
        : `Structures on the home world at Mark ${criterion.minMark === 2 ? 'II' : 'III'} or better`;
    case 'departmentsAtLevel':
      return `Departments at level ${criterion.level} or higher`;
    case 'interstellarPowerPartners':
      return criterion.minTier === null
        ? 'Interstellar Powers among your Influence Partners'
        : `Interstellar Powers among your Influence Partners, at ${tierName(criterion.minTier)}`;
    default:
      return FLAGS[criterion.measure] ?? COUNTS[criterion.measure] ?? criterion.measure;
  }
}

/** Whether a criterion is a yes-or-no fact rather than a count. */
export function isFlag({ criterion }: CriterionProgress): boolean {
  return Object.hasOwn(FLAGS, criterion.measure);
}

/** The progress toward a criterion: "Done" / "Not yet" for a fact, "value of target" for a count. */
export function criterionProgress(progress: CriterionProgress): string {
  if (isFlag(progress)) return progress.met ? 'Done' : 'Not yet';
  return `${formatNumber(progress.value)} of ${formatNumber(progress.target)}`;
}
