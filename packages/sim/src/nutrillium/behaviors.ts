// The nine Nutrillium behaviors (0102 N1), NT-1 to NT-9, as materials. NT-1 to NT-6 are unstable:
// they're held in containment (0060 40d), and all of them but NT-5 decay outside it, fastest at
// the bottom of the ladder (0102 N2). NT-7 to NT-9 are the essentials and keep anywhere.

import { z } from 'zod';

export const NUTRILLIUM_IDS = [
  'nt-1',
  'nt-2',
  'nt-3',
  'nt-4',
  'nt-5',
  'nt-6',
  'nt-7',
  'nt-8',
  'nt-9',
] as const;

export const NutrilliumIdSchema = z.enum(NUTRILLIUM_IDS);
export type NutrilliumId = z.infer<typeof NutrilliumIdSchema>;

/** The unstable behaviors: held in containment, vented when unwanted (NT-1 to NT-6). */
export const UNSTABLE_IDS = ['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-5', 'nt-6'] as const;
export const UnstableIdSchema = z.enum(UNSTABLE_IDS);
export type UnstableId = z.infer<typeof UnstableIdSchema>;

/** The behaviors that decay outside containment (all the unstable ones but NT-5). */
export const DECAYING_IDS = ['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-6'] as const;
export type DecayingId = (typeof DECAYING_IDS)[number];

export interface NutrilliumBehavior {
  readonly id: NutrilliumId;
  readonly number: number;
  /** The behavior's name in the glossary (Flash, Static, …). */
  readonly name: string;
}

export const NUTRILLIUM_BEHAVIORS: readonly NutrilliumBehavior[] = Object.freeze(
  ['Flash', 'Static', 'Bloom', 'Echo', 'Rift', 'Anchor', 'Slow', 'Burn', 'Fold'].map((name, i) =>
    Object.freeze({ id: NUTRILLIUM_IDS[i] as NutrilliumId, number: i + 1, name }),
  ),
);

export const isUnstable = (id: NutrilliumId): id is UnstableId =>
  (UNSTABLE_IDS as readonly string[]).includes(id);

export const decays = (id: NutrilliumId): id is DecayingId =>
  (DECAYING_IDS as readonly string[]).includes(id);

/** "NT-1 (Flash)". */
export function behaviorLabel(id: NutrilliumId): string {
  const behavior = NUTRILLIUM_BEHAVIORS.find((b) => b.id === id) as NutrilliumBehavior;
  return `NT-${String(behavior.number)} (${behavior.name})`;
}
