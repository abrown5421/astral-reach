// Trait tagging for the life model (AR-0081, 0095 L3). Every field of a life schema is tagged:
// mechanical (a rule reads it), descriptive (it feeds Characterization) or a reference (an ID that
// points elsewhere, not a trait). A field that is neither mechanical nor descriptive is cut.
// Numeric traits carry their unit, and the unit shows in the field's name (principle 5).

import { z } from 'zod';

export const TRAIT_USES = ['mechanical', 'descriptive', 'reference'] as const;
export type TraitUse = (typeof TRAIT_USES)[number];

/**
 * Units for numeric traits, with the suffix each requires in the field name. Percentages (0–100)
 * and probabilities (0–1) are bounded by the schema and need no suffix.
 */
export const TRAIT_UNITS = {
  percent: '',
  probability: '',
  count: 'Count',
  kg: 'Kg',
  meters: 'Meters',
  kelvin: 'Kelvin',
  g: 'G',
  bar: 'Bar',
  earthRadiation: 'EarthRadiation',
  gameYears: 'GameYears',
} as const;
export type TraitUnit = keyof typeof TRAIT_UNITS;

export interface TraitTag {
  readonly use: TraitUse;
  /** For numbers and numeric ranges. */
  readonly unit?: TraitUnit;
  /** What the trait is for: the rule that reads it, or what the text says with it. */
  readonly note: string;
}

/** The tags of every life trait, keyed by schema. Read by the tag-completeness test. */
export const lifeTraits = z.registry<TraitTag>();

function tag<T extends z.ZodType>(schema: T, meta: TraitTag): T {
  lifeTraits.add(schema, meta);
  return schema;
}

/** A trait a rule reads. */
export function mechanical<T extends z.ZodType>(schema: T, note: string, unit?: TraitUnit): T {
  return tag(schema, unit ? { use: 'mechanical', unit, note } : { use: 'mechanical', note });
}

/** A trait only Characterization reads. */
export function descriptive<T extends z.ZodType>(schema: T, note: string, unit?: TraitUnit): T {
  return tag(schema, unit ? { use: 'descriptive', unit, note } : { use: 'descriptive', note });
}

/** An ID pointing at another thing (a species, a body, an Enclave). Not a trait. */
export function reference<T extends z.ZodType>(schema: T, note: string): T {
  return tag(schema, { use: 'reference', note });
}

/** 0–100. */
export const percent = () => z.number().min(0).max(100);
/** 0–1. */
export const probability = () => z.number().min(0).max(1);
/** A non-negative amount in a named unit. */
export const amount = () => z.number().nonnegative();
/** An inclusive range, min ≤ max. */
export const numericRange = () =>
  z
    .strictObject({ min: z.number(), max: z.number() })
    .refine((r) => r.min <= r.max, { message: 'min must not exceed max' });
export type NumericRange = z.infer<ReturnType<typeof numericRange>>;
