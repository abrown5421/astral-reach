// Building blocks for the tuning registry (0090 T2). Most numbers are still open questions, so each
// value lives here, tagged with the numbers question it belongs to (`Q117`) until a decision
// settles it (`settled: '0104'`). Rules read values through the registry, never as literals.

import { z } from 'zod';
import { deepFreeze } from '../util/freeze.js';

/** What a tuning value measures. Game-time durations use `gameDuration` (GameDuration, AR-0003). */
export const TuningUnitSchema = z.enum([
  'count',
  'fraction',
  'multiplier',
  'amount',
  'gameDuration',
  'realDuration',
  'distance',
  'bytes',
]);
export type TuningUnit = z.infer<typeof TuningUnitSchema>;

/**
 * Where a value comes from: an open numbers question, the decision that settled it, or (for
 * engine settings that aren't game design, like safety limits) the ticket that set it.
 */
export const TuningSourceSchema = z.union([
  z.strictObject({ question: z.string().regex(/^Q\d+$/, 'A question tag looks like "Q117".') }),
  z.strictObject({
    settled: z.string().regex(/^\d{4}$/, 'A settled marker is a decision number like "0104".'),
  }),
  z.strictObject({
    engine: z.string().regex(/^AR-\d{4}$/, 'An engine setting names its ticket, like "AR-0010".'),
  }),
]);
export type TuningSource = z.infer<typeof TuningSourceSchema>;

const MetadataSchema = z.strictObject({
  unit: TuningUnitSchema,
  description: z.string().trim().min(1),
  source: TuningSourceSchema,
});

/** One tuning value with its metadata. */
export interface TuningEntry<T> {
  readonly value: T;
  readonly unit: TuningUnit;
  readonly description: string;
  readonly source: TuningSource;
}

/** The definition of one entry: a Zod schema for the value, plus the value and its metadata. */
export interface TuningDefinition<S extends z.ZodType> {
  readonly schema: S;
  readonly value: z.input<S>;
  readonly unit: TuningUnit;
  readonly description: string;
  readonly source: TuningSource;
}

/** Thrown when a tuning entry is invalid. The message names the entry's path. */
export class TuningError extends Error {
  readonly path: string;

  constructor(path: string, message: string) {
    super(`tuning.${path}: ${message}`);
    this.name = 'TuningError';
    this.path = path;
  }
}

/** A definition made by {@link entry}; the marker tells entries apart from areas. */
export type MarkedTuningDefinition<S extends z.ZodType> = TuningDefinition<S> & {
  readonly kind: 'tuningEntry';
};

/** Declares one tuning entry. Validation happens in {@link defineTuning}. */
export function entry<S extends z.ZodType>(
  definition: TuningDefinition<S>,
): MarkedTuningDefinition<S> {
  return { ...definition, kind: 'tuningEntry' };
}

/** A tree of areas whose leaves are entries. */
export type TuningTree = { readonly [key: string]: TuningTree | MarkedTuningDefinition<z.ZodType> };

/** The validated, read-only registry built from a {@link TuningTree}. */
export type TuningRegistry<T extends TuningTree> = {
  readonly [K in keyof T]: T[K] extends MarkedTuningDefinition<infer S>
    ? TuningEntry<z.output<S>>
    : T[K] extends TuningTree
      ? TuningRegistry<T[K]>
      : never;
};

function isDefinition(node: unknown): node is MarkedTuningDefinition<z.ZodType> {
  return typeof node === 'object' && node !== null && 'kind' in node && node.kind === 'tuningEntry';
}

function build(tree: TuningTree, prefix: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, node] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (!/^[a-z][a-zA-Z0-9]*$/.test(key)) {
      throw new TuningError(path, 'keys are lowerCamelCase.');
    }
    if (isDefinition(node)) {
      const metadata = MetadataSchema.safeParse({
        unit: node.unit,
        description: node.description,
        source: node.source,
      });
      if (!metadata.success) {
        throw new TuningError(
          path,
          `needs a unit, a description and a source (a question tag or a settled marker): ${z.prettifyError(metadata.error)}`,
        );
      }
      const value = node.schema.safeParse(node.value);
      if (!value.success) {
        throw new TuningError(path, `invalid value: ${z.prettifyError(value.error)}`);
      }
      out[key] = { value: value.data, ...metadata.data };
    } else if (typeof node === 'object' && node !== null) {
      out[key] = build(node, path);
    } else {
      throw new TuningError(path, 'must be an area or an entry made with entry().');
    }
  }
  return out;
}

/** Validates every entry with Zod and returns the registry, deep-frozen so it can't change at runtime. */
export function defineTuning<T extends TuningTree>(tree: T): TuningRegistry<T> {
  return deepFreeze(build(tree, '')) as TuningRegistry<T>;
}

/** An entry found by {@link listTuning}, with its dotted path (`lifecycle.neglectGracePeriod`). */
export interface ListedTuningEntry {
  readonly path: string;
  readonly entry: TuningEntry<unknown>;
}

function isEntry(node: unknown): node is TuningEntry<unknown> {
  return (
    typeof node === 'object' &&
    node !== null &&
    'source' in node &&
    'unit' in node &&
    'value' in node
  );
}

/** Every entry in a registry, in definition order. */
export function listTuning(registry: object): ListedTuningEntry[] {
  const found: ListedTuningEntry[] = [];
  const walk = (node: object, prefix: string): void => {
    for (const [key, child] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (isEntry(child)) found.push({ path, entry: child });
      else if (typeof child === 'object' && child !== null) walk(child, path);
    }
  };
  walk(registry, '');
  return found;
}

/** The entries tagged with one numbers question (for E36 tuning tickets and the debug panel). */
export function tuningForQuestion(registry: object, question: string): ListedTuningEntry[] {
  return listTuning(registry).filter(
    ({ entry: e }) => 'question' in e.source && e.source.question === question,
  );
}
