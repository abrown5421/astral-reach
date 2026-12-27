// Text types (AR-0063; 0035 AI-4, 0083, 0093): every kind of prose the game shows, such as an
// Enclave profile, a species description, a successor bio or an event line. Each type declares
// the facts it's written from (a Zod schema), its fallback tier, its hard length limit, and
// whether it arrives inline with a view or is fetched when opened.
//
// Facts come from pure functions over seeded and stored data. Text is only ever shown: nothing
// reads it to make a decision (CLAUDE.md architecture rule 12).

import { z } from 'zod';
import type { PlayerTextKind } from '../moderation/index.js';

/**
 * Fallback tiers, in the order text falls back to templates near a spending cap (0083 65d): event
 * text first, then descriptions, showcase text (profiles, Epithets, stories) last.
 */
export const TEXT_TIERS = ['event', 'description', 'showcase'] as const;
export const TextTierSchema = z.enum(TEXT_TIERS);
export type TextTier = z.infer<typeof TextTierSchema>;

/**
 * How text reaches the player (0093): `short` text (event lines) arrives inline with the view;
 * `long` prose (profiles, bios, histories) is fetched when the player opens it.
 */
export const TEXT_DELIVERIES = ['short', 'long'] as const;
export const TextDeliverySchema = z.enum(TEXT_DELIVERIES);
export type TextDelivery = z.infer<typeof TextDeliverySchema>;

/** A text type's ID: lowercase words joined by hyphens, e.g. `enclave-profile`. */
export const TextTypeIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'Lowercase words joined by hyphens.');
export type TextTypeId = z.infer<typeof TextTypeIdSchema>;

/** One kind of prose. */
export interface TextType<Facts extends z.ZodType = z.ZodType> {
  readonly id: TextTypeId;
  readonly tier: TextTier;
  readonly delivery: TextDelivery;
  /** The hard length limit in characters, for template and AI text alike (0083 65e). */
  readonly maxLength: number;
  /** The facts the text is written from. */
  readonly facts: Facts;
  /**
   * Top-level facts players wrote (names, notes), and their kind: the template engine sanitizes
   * them before rendering (AR-0065). A fact may be a string or an array of strings.
   */
  readonly playerText: Readonly<Record<string, PlayerTextKind>>;
  /**
   * Sample facts, including the longest valid values, that tests render with every template
   * version and many seeds to hold the length limit and pin each version's output.
   */
  readonly examples: readonly z.input<Facts>[];
}

/** Declares a text type. Throws on an invalid definition (a programming error, caught by tests). */
export function defineTextType<Facts extends z.ZodType>(definition: {
  readonly id: string;
  readonly tier: TextTier;
  readonly delivery: TextDelivery;
  readonly maxLength: number;
  readonly facts: Facts;
  readonly playerText?: Readonly<Record<string, PlayerTextKind>>;
  readonly examples?: readonly z.input<Facts>[];
}): TextType<Facts> {
  if (!TextTypeIdSchema.safeParse(definition.id).success) {
    throw new Error(
      `A text type ID is lowercase words joined by hyphens (got "${definition.id}").`,
    );
  }
  if (!TextTierSchema.safeParse(definition.tier).success) {
    throw new Error(`Text type ${definition.id} has an unknown tier "${String(definition.tier)}".`);
  }
  if (!TextDeliverySchema.safeParse(definition.delivery).success) {
    throw new Error(
      `Text type ${definition.id} has an unknown delivery "${String(definition.delivery)}".`,
    );
  }
  if (!Number.isInteger(definition.maxLength) || definition.maxLength < 1) {
    throw new Error(`Text type ${definition.id} needs a positive whole maxLength.`);
  }
  for (const [index, example] of (definition.examples ?? []).entries()) {
    if (!definition.facts.safeParse(example).success) {
      throw new Error(
        `Text type ${definition.id} example ${index} doesn't match its facts schema.`,
      );
    }
  }
  return Object.freeze({
    ...definition,
    playerText: Object.freeze({ ...definition.playerText }),
    examples: Object.freeze([...(definition.examples ?? [])]),
  });
}

/** The result of checking facts against a text type. */
export type FactsResult<Facts> =
  | { readonly ok: true; readonly facts: Facts }
  | { readonly ok: false; readonly issues: readonly string[] };

/** Validates facts for a text type, returning the parsed facts or the problems. */
export function checkFacts<Facts extends z.ZodType>(
  type: TextType<Facts>,
  facts: unknown,
): FactsResult<z.output<Facts>> {
  const parsed = type.facts.safeParse(facts);
  if (parsed.success) return { ok: true, facts: parsed.data };
  return {
    ok: false,
    issues: parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || '(facts)'}: ${issue.message}`,
    ),
  };
}

/** A set of text types with a lookup. */
export interface TextTypeRegistry {
  readonly types: readonly TextType[];
  readonly get: (id: string) => TextType | undefined;
}

/** Builds a registry. Throws if an ID repeats (a programming error, caught by tests). */
export function defineTextTypeRegistry(types: readonly TextType[]): TextTypeRegistry {
  const byId = new Map<string, TextType>();
  for (const type of types) {
    if (byId.has(type.id)) throw new Error(`Text type ${type.id} is registered twice.`);
    byId.set(type.id, type);
  }
  return Object.freeze({
    types: Object.freeze([...byId.values()]),
    get: (id: string) => byId.get(id),
  });
}
