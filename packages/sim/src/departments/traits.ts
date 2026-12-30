// Department Head traits (AR-0106; 0055 46c). Each trait has one clear benefit and one clear
// drawback, each on one of three axes: speed (task durations), quality (how good a task's result
// is) and risk (how likely a task goes wrong). A Deputy has no trait: every axis neutral (0097 D3).
//
// Data, so the list can grow: a new trait is a new ID in schema.ts and an entry here. Tasks read the
// effects through `headEffects`; durations already do (duration.ts), and the task kinds of later
// epics read quality and risk.

import { tuning } from '../tuning/index.js';
import type { HeadTraitId } from './schema.js';

/** What a trait's benefit or drawback acts on. */
export type HeadTraitAxis = 'speed' | 'quality' | 'risk';

/** A head trait: its glossary-style name and its one benefit and one drawback. */
export interface HeadTrait {
  readonly id: HeadTraitId;
  readonly name: string;
  readonly benefit: HeadTraitAxis;
  readonly drawback: HeadTraitAxis;
}

/** Every head trait. Each pairs two different axes, so every trait is a real trade. */
export const HEAD_TRAITS: Readonly<Record<HeadTraitId, HeadTrait>> = {
  driven: { id: 'driven', name: 'Driven', benefit: 'speed', drawback: 'risk' },
  pragmatic: { id: 'pragmatic', name: 'Pragmatic', benefit: 'speed', drawback: 'quality' },
  meticulous: { id: 'meticulous', name: 'Meticulous', benefit: 'quality', drawback: 'speed' },
  daring: { id: 'daring', name: 'Daring', benefit: 'quality', drawback: 'risk' },
  cautious: { id: 'cautious', name: 'Cautious', benefit: 'risk', drawback: 'speed' },
  conventional: {
    id: 'conventional',
    name: 'Conventional',
    benefit: 'risk',
    drawback: 'quality',
  },
};

/** How a benefit or drawback on each axis reads, at a glance. */
export const HEAD_AXIS_TEXT: Readonly<
  Record<HeadTraitAxis, { readonly benefit: string; readonly drawback: string }>
> = {
  speed: { benefit: 'faster tasks', drawback: 'slower tasks' },
  quality: { benefit: 'better results', drawback: 'rougher results' },
  risk: { benefit: 'fewer mishaps', drawback: 'more mishaps' },
};

/**
 * A head's effects as multipliers. `speed` multiplies durations (below 1 is faster), `quality`
 * multiplies a result's quality (above 1 is better) and `risk` multiplies the odds of a mishap
 * (below 1 is safer).
 */
export interface HeadEffects {
  readonly speed: number;
  readonly quality: number;
  readonly risk: number;
}

/** A Deputy's effects: nothing either way (0097 D3). */
export const DEPUTY_EFFECTS: HeadEffects = { speed: 1, quality: 1, risk: 1 };

/** The effects of a head with `trait`, or a Deputy's when there's no head. */
export function headEffects(trait: HeadTraitId | null): HeadEffects {
  if (trait === null) return DEPUTY_EFFECTS;
  const { benefit, drawback } = HEAD_TRAITS[trait];
  const strength = tuning.departments.headTraitStrength.value;
  // Good is faster (speed below 1), better (quality above 1) and safer (risk below 1).
  const good: Record<HeadTraitAxis, number> = {
    speed: 1 - strength,
    quality: 1 + strength,
    risk: 1 - strength,
  };
  const bad: Record<HeadTraitAxis, number> = {
    speed: 1 + strength,
    quality: 1 - strength,
    risk: 1 + strength,
  };
  const effect = (axis: HeadTraitAxis): number =>
    axis === benefit ? good[axis] : axis === drawback ? bad[axis] : 1;
  return { speed: effect('speed'), quality: effect('quality'), risk: effect('risk') };
}
