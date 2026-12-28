// The template engine (AR-0064; 0035, 0093): template text from facts, the subject's text seed and
// the galaxy's pinned template version. Pure: the same facts, seed and version always give the
// same words, so template text is never stored.
//
// Template syntax (docs/procedures/writing-templates.md explains how to write them):
// - `{fact}` or `{fact.path}`: a fact's value. Numbers get thousands separators.
// - `{fact|filter|filter:arg:arg}`: filters, left to right:
//   `cap` (capitalize), `lower`, `a` ("a ship", "an Enclave"), `possessive` ("Vale's", "Kess's"),
//   `number`, `count:ship:ships` ("1 ship", "3 ships"), `noun:ship:ships` (the word only),
//   `quoted` ("“Vale”"), `list` ("A, B and C"). Filters apply to each item of a list until `list`.
// - `{#if fact}…{#else}…{/if}`, or `{#if !fact}`: a section shown when the fact is truthy (true, a
//   number other than 0, a non-empty string or list).
// - `{#pick}one{#or}two{#or}three{/pick}`: one variant, chosen by the subject's seed. Each pick
//   draws by its place in the template, so changing a fact never reshuffles other picks.
// - `{{` and `}}`: literal braces.
// After rendering, runs of spaces become one, spaces before punctuation go, and lines are trimmed.

import type { z } from 'zod';
import { sanitizePlayerText } from '../moderation/index.js';
import { createRng, type Seed } from '../rng/index.js';
import { streamSeed } from '../seed/index.js';
import {
  capitalize,
  countOf,
  formatNumber,
  listOf,
  noun,
  possessive,
  withArticle,
} from './grammar.js';
import { textSlotId, type TextSlot } from './slots.js';
import { checkFacts, type TextType } from './types.js';

/** A template problem: a programming error, caught by the template tests. */
export class TemplateError extends Error {
  override readonly name = 'TemplateError';
}

type Filter = { readonly name: string; readonly args: readonly string[] };
type Node =
  | { readonly kind: 'text'; readonly text: string }
  | {
      readonly kind: 'value';
      readonly path: readonly string[];
      readonly filters: readonly Filter[];
    }
  | {
      readonly kind: 'if';
      readonly path: readonly string[];
      readonly negate: boolean;
      readonly then: readonly Node[];
      readonly otherwise: readonly Node[];
    }
  | {
      readonly kind: 'pick';
      readonly index: number;
      readonly options: readonly (readonly Node[])[];
    };

/** A parsed template: its nodes and how many picks it has. */
export interface CompiledTemplate {
  readonly source: string;
  readonly nodes: readonly Node[];
  readonly picks: number;
}

const FILTERS: Readonly<Record<string, number>> = {
  cap: 0,
  lower: 0,
  a: 0,
  possessive: 0,
  number: 0,
  count: 2,
  noun: 2,
  quoted: 0,
  list: 0,
};

const PATH = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;

function parsePath(text: string, source: string): string[] {
  if (!PATH.test(text)) throw new TemplateError(`Bad fact path "${text}" in template: ${source}`);
  return text.split('.');
}

type Tag =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'tag'; readonly body: string };

function tokenize(source: string): Tag[] {
  const tags: Tag[] = [];
  let text = '';
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];
    if ((char === '{' && next === '{') || (char === '}' && next === '}')) {
      text += char;
      i++;
      continue;
    }
    if (char === '}') throw new TemplateError(`Unmatched "}" at ${i} in template: ${source}`);
    if (char !== '{') {
      text += char;
      continue;
    }
    const end = source.indexOf('}', i);
    if (end === -1) throw new TemplateError(`Unclosed "{" at ${i} in template: ${source}`);
    if (text !== '') tags.push({ kind: 'text', text });
    text = '';
    tags.push({ kind: 'tag', body: source.slice(i + 1, end).trim() });
    i = end;
  }
  if (text !== '') tags.push({ kind: 'text', text });
  return tags;
}

/** Parses a template. Throws a TemplateError on bad syntax. */
export function compileTemplate(source: string): CompiledTemplate {
  const tags = tokenize(source);
  let position = 0;
  let picks = 0;

  // Parses nodes until one of `stops` (a control tag), which it returns without consuming.
  const parseNodes = (stops: readonly string[]): { nodes: Node[]; stop: string | null } => {
    const nodes: Node[] = [];
    while (position < tags.length) {
      const tag = tags[position];
      if (tag === undefined) break;
      if (tag.kind === 'text') {
        nodes.push({ kind: 'text', text: tag.text });
        position++;
        continue;
      }
      const body = tag.body;
      if (stops.includes(body)) return { nodes, stop: body };
      position++;
      if (body.startsWith('#if ')) {
        const condition = body.slice(4).trim();
        const negate = condition.startsWith('!');
        const path = parsePath(negate ? condition.slice(1).trim() : condition, source);
        const then = parseNodes(['#else', '/if']);
        let otherwise: Node[] = [];
        if (then.stop === '#else') {
          position++;
          const rest = parseNodes(['/if']);
          if (rest.stop !== '/if') throw new TemplateError(`Unclosed {#if} in template: ${source}`);
          otherwise = rest.nodes;
        } else if (then.stop !== '/if') {
          throw new TemplateError(`Unclosed {#if} in template: ${source}`);
        }
        position++;
        nodes.push({ kind: 'if', path, negate, then: then.nodes, otherwise });
        continue;
      }
      if (body === '#pick') {
        const index = picks++;
        const options: Node[][] = [];
        for (;;) {
          const option = parseNodes(['#or', '/pick']);
          if (option.stop === null)
            throw new TemplateError(`Unclosed {#pick} in template: ${source}`);
          options.push(option.nodes);
          position++;
          if (option.stop === '/pick') break;
        }
        if (options.length < 2)
          throw new TemplateError(`A {#pick} needs at least two variants: ${source}`);
        nodes.push({ kind: 'pick', index, options });
        continue;
      }
      if (body.startsWith('#') || body.startsWith('/')) {
        throw new TemplateError(`Unexpected {${body}} in template: ${source}`);
      }
      const [pathText = '', ...filterTexts] = body.split('|').map((part) => part.trim());
      const filters = filterTexts.map((text): Filter => {
        const [name = '', ...args] = text.split(':');
        const arity = FILTERS[name];
        if (arity === undefined)
          throw new TemplateError(`Unknown filter "${name}" in template: ${source}`);
        if (args.length !== arity) {
          throw new TemplateError(
            `Filter "${name}" takes ${arity} argument(s) in template: ${source}`,
          );
        }
        return { name, args };
      });
      nodes.push({ kind: 'value', path: parsePath(pathText, source), filters });
    }
    return { nodes, stop: null };
  };

  const parsed = parseNodes([]);
  if (position < tags.length) throw new TemplateError(`Unexpected tag in template: ${source}`);
  return Object.freeze({ source, nodes: parsed.nodes, picks });
}

function lookup(facts: unknown, path: readonly string[], source: string): unknown {
  let value: unknown = facts;
  for (const key of path) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) {
      throw new TemplateError(`The facts have no "${path.join('.')}" for template: ${source}`);
    }
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

function truthy(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined && value !== false && value !== 0 && value !== '';
}

type Value = string | number | readonly Value[];

function asText(value: unknown, source: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatNumber(value);
  throw new TemplateError(`Can't write ${JSON.stringify(value)} as text in template: ${source}`);
}

function applyFilter(value: Value, filter: Filter, source: string): Value {
  const [one = '', many = ''] = filter.args;
  if (filter.name === 'list') {
    if (!Array.isArray(value))
      throw new TemplateError(`"list" needs a list in template: ${source}`);
    return listOf(value.map((item) => asText(item, source)));
  }
  if (filter.name === 'count' || filter.name === 'noun') {
    const count = Array.isArray(value) ? value.length : value;
    if (typeof count !== 'number')
      throw new TemplateError(`"${filter.name}" needs a number in template: ${source}`);
    return filter.name === 'count' ? countOf(count, one, many) : noun(count, one, many);
  }
  if (Array.isArray(value)) return value.map((item: Value) => applyFilter(item, filter, source));
  const text = asText(value, source);
  switch (filter.name) {
    case 'cap':
      return capitalize(text);
    case 'lower':
      return text.toLowerCase();
    case 'a':
      return withArticle(text);
    case 'possessive':
      return possessive(text);
    case 'number':
      if (typeof value !== 'number')
        throw new TemplateError(`"number" needs a number in template: ${source}`);
      return formatNumber(value);
    case 'quoted':
      return `“${text}”`;
    default:
      throw new TemplateError(`Unknown filter "${filter.name}" in template: ${source}`);
  }
}

function toValue(value: unknown, source: string): Value {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (Array.isArray(value)) return value.map((item) => toValue(item, source));
  throw new TemplateError(`Can't write ${JSON.stringify(value)} in template: ${source}`);
}

function renderNodes(
  nodes: readonly Node[],
  facts: unknown,
  draws: readonly number[],
  source: string,
): string {
  let out = '';
  for (const node of nodes) {
    switch (node.kind) {
      case 'text':
        out += node.text;
        break;
      case 'value': {
        let value = toValue(lookup(facts, node.path, source), source);
        for (const filter of node.filters) value = applyFilter(value, filter, source);
        if (Array.isArray(value))
          throw new TemplateError(`A list needs the "list" filter in template: ${source}`);
        out += asText(value, source);
        break;
      }
      case 'if': {
        const shown = truthy(lookup(facts, node.path, source)) !== node.negate;
        out += renderNodes(shown ? node.then : node.otherwise, facts, draws, source);
        break;
      }
      case 'pick': {
        const draw = draws[node.index] ?? 0;
        const option = node.options[draw % node.options.length] ?? [];
        out += renderNodes(option, facts, draws, source);
        break;
      }
    }
  }
  return out;
}

/** Tidies rendered text: one space between words, none before punctuation, trimmed lines. */
function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]+/g, ' ')
        .replace(/ ([.,;:!?)”])/g, '$1')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Cuts text to `limit` characters at a word boundary, ending in "…". A last resort: tests keep templates under their limits. */
function fitTo(text: string, limit: number): string {
  const chars = [...text];
  if (chars.length <= limit) return text;
  const cut = chars.slice(0, limit - 1).join('');
  // Keep the cut as is when it ends a word; otherwise back up to the last space, if not too far.
  if (/\s/.test(chars[limit - 1] ?? ' ')) return `${cut.trimEnd()}…`;
  const space = cut.lastIndexOf(' ');
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The seed a subject's text variants are drawn from: the galaxy's seed and the text slot. */
export function textSeed(galaxySeed: Seed, slot: TextSlot): Seed {
  return streamSeed(galaxySeed, 'text', textSlotId(slot));
}

/** Renders a compiled template with already-checked facts. */
export function renderCompiled(template: CompiledTemplate, facts: unknown, seed: Seed): string {
  const rng = createRng(seed);
  const draws = Array.from({ length: template.picks }, () => rng.nextUint32());
  return tidy(renderNodes(template.nodes, facts, draws, template.source));
}

/** A template version's templates, by text type ID. */
export type TemplateSet = Readonly<Record<string, CompiledTemplate>>;

/** Where a galaxy's template for a text type comes from. */
export interface ResolvedTemplate {
  /** The version the template belongs to. */
  readonly version: number;
  readonly template: CompiledTemplate;
}

/** Every template version, by version number. */
export interface TemplateVersions {
  readonly versions: readonly number[];
  readonly get: (version: number) => TemplateSet | undefined;
  /**
   * The template a galaxy pinned to `version` renders a text type with (0116): the newest version
   * no newer than `version` that has one, or else the oldest version that has one (the version
   * that introduced the type). Undefined if no version has a template for it.
   */
  readonly templateFor: (version: number, typeId: string) => ResolvedTemplate | undefined;
}

/** Compiles each version's template sources. Throws a TemplateError on any bad template. */
export function defineTemplateVersions(
  sources: Readonly<Record<number, Readonly<Record<string, string>>>>,
): TemplateVersions {
  const compiled = new Map<number, TemplateSet>();
  for (const [key, set] of Object.entries(sources)) {
    const version = Number(key);
    if (!Number.isInteger(version) || version < 1)
      throw new TemplateError(`Bad template version ${key}.`);
    const templates: Record<string, CompiledTemplate> = {};
    for (const [type, source] of Object.entries(set)) templates[type] = compileTemplate(source);
    compiled.set(version, Object.freeze(templates));
  }
  const versions = Object.freeze([...compiled.keys()].sort((a, b) => a - b));
  const templateFor = (pinned: number, typeId: string): ResolvedTemplate | undefined => {
    const having = versions.filter((version) => Object.hasOwn(compiled.get(version) ?? {}, typeId));
    const chosen = having.filter((version) => version <= pinned).at(-1) ?? having[0];
    const template = chosen === undefined ? undefined : compiled.get(chosen)?.[typeId];
    return chosen === undefined || template === undefined
      ? undefined
      : { version: chosen, template };
  };
  return Object.freeze({ versions, get: (version: number) => compiled.get(version), templateFor });
}

/** Facts with the text type's player-written values sanitized (AR-0065). */
function sanitizedFacts(type: TextType, facts: unknown): unknown {
  if (facts === null || typeof facts !== 'object' || Array.isArray(facts)) return facts;
  const copy: Record<string, unknown> = { ...(facts as Record<string, unknown>) };
  for (const [key, kind] of Object.entries(type.playerText)) {
    const value = copy[key];
    if (typeof value === 'string') copy[key] = sanitizePlayerText(value, kind);
    else if (Array.isArray(value)) {
      copy[key] = value.map((item: unknown) =>
        typeof item === 'string' ? sanitizePlayerText(item, kind) : item,
      );
    }
  }
  return copy;
}

/**
 * Template text for a text type: its facts (checked against the type's schema), the subject's
 * text seed ({@link textSeed}) and the galaxy's template version, which picks the type's template
 * as `templateFor` says (0116). Throws a TemplateError if the facts are invalid, the version isn't
 * registered or no version has a template for the type; the result never exceeds the type's
 * length limit.
 */
export function renderTemplate<Facts extends z.ZodType>(
  type: TextType<Facts>,
  facts: z.input<Facts>,
  seed: Seed,
  templateVersion: number,
  templates: TemplateVersions,
): string {
  const checked = checkFacts(type, facts);
  if (!checked.ok)
    throw new TemplateError(`Invalid facts for ${type.id}: ${checked.issues.join('; ')}`);
  if (templates.get(templateVersion) === undefined)
    throw new TemplateError(`Template version ${templateVersion} isn't registered.`);
  const resolved = templates.templateFor(templateVersion, type.id);
  if (resolved === undefined) {
    throw new TemplateError(`No template version has a template for ${type.id}.`);
  }
  return fitTo(
    renderCompiled(resolved.template, sanitizedFacts(type, checked.facts), seed),
    type.maxLength,
  );
}
