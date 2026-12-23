// The blocklist check (AR-0034, 0087 86d and 86h): one slur and hate-term list for every piece of
// public player text: display names now; chat, Commander, dominion, currency, ship, colony and
// Process names later. Pure, so the web app checks before sending and the API checks again.
//
// It catches the common evasions: case, accents, look-alike letters from other alphabets, digit
// and symbol swaps (n1gg3r-style), spacing and punctuation between letters, and stretched letters.
// It keeps false positives low two ways:
// - each letter of a term may repeat but not disappear, so a term spelled with a double letter
//   doesn't match the ordinary word with a single one;
// - `word` entries match only whole words (plus s, es, z), and `anywhere` entries skip known
//   ordinary words that contain them (INNOCENT_WORDS).
//
// The result names a category, never the matched term. The list is data (blocklist.data.ts,
// encoded); `tools/blocklist.mjs` explains how to change it.

import { BLOCKLIST_DATA } from './blocklist.data.js';

export type BlocklistCategory = 'slur' | 'hate';

/** `word`: a whole word (plus s, es, z). `anywhere`: inside any word, or across them. */
export type BlocklistMatch = 'word' | 'anywhere';

/** One entry of the data file: [ROT13-encoded term, category, how it matches]. */
export type BlocklistEntry = readonly [
  encoded: string,
  category: BlocklistCategory,
  match: BlocklistMatch,
];

export type BlocklistResult =
  { readonly allowed: true } | { readonly allowed: false; readonly category: BlocklistCategory };

/** Ordinary words that contain an `anywhere` term; removed before searching inside words. */
const INNOCENT_WORDS: readonly string[] = ['sniggered', 'sniggering', 'sniggers', 'snigger'];

/** Digit and symbol swaps for letters. */
const SWAPS: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  $: 's',
  '!': 'i',
  '|': 'i',
  '+': 't',
  '€': 'e',
};

/** Letters from other alphabets that look like Latin ones (Cyrillic and Greek). */
const LOOK_ALIKES: Readonly<Record<string, string>> = {
  а: 'a',
  в: 'b',
  е: 'e',
  ё: 'e',
  к: 'k',
  м: 'm',
  н: 'h',
  о: 'o',
  р: 'p',
  с: 'c',
  т: 't',
  у: 'y',
  х: 'x',
  і: 'i',
  ј: 'j',
  ѕ: 's',
  α: 'a',
  ε: 'e',
  ι: 'i',
  κ: 'k',
  ν: 'v',
  ο: 'o',
  ρ: 'p',
  τ: 't',
  υ: 'u',
};

function rot13(text: string): string {
  return text.replace(/[a-z]/g, (c) =>
    String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97),
  );
}

/** `aab` → `a{2,}b+`: each run of a letter may grow but not shrink. */
function stretchable(term: string): string {
  let pattern = '';
  for (let i = 0; i < term.length;) {
    let j = i;
    while (j < term.length && term[j] === term[i]) j++;
    const run = j - i;
    pattern += run === 1 ? `${term[i]}+` : `${term[i]}{${run},}`;
    i = j;
  }
  return pattern;
}

interface CompiledEntry {
  readonly category: BlocklistCategory;
  readonly match: BlocklistMatch;
  readonly pattern: RegExp;
}

function compile(entries: readonly BlocklistEntry[]): readonly CompiledEntry[] {
  return entries.map(([encoded, category, match]) => {
    const body = stretchable(rot13(encoded));
    const pattern = match === 'word' ? new RegExp(`^${body}(?:e?s+|z+)?$`) : new RegExp(body);
    return { category, match, pattern };
  });
}

const COMPILED = compile(BLOCKLIST_DATA);

/** Lowercase Latin letters and spaces: accents, look-alikes and swaps undone, the rest spaces. */
export function normalizeForBlocklist(text: string): string {
  const lower = text.normalize('NFKC').toLowerCase();
  let out = '';
  for (const char of lower.normalize('NFD')) {
    if (/\p{M}/u.test(char) || /[\u200b-\u200d\u2060\ufeff]/.test(char)) continue;
    const mapped = SWAPS[char] ?? LOOK_ALIKES[char] ?? char;
    out += /^[a-z]$/.test(mapped) ? mapped : ' ';
  }
  return out;
}

/** The text's words, with runs of single letters ("n i c e", "n.i.c.e") joined into one. */
function wordsOf(normalized: string): string[] {
  const words: string[] = [];
  let letters = '';
  for (const part of normalized.split(' ').filter((p) => p !== '')) {
    if (part.length === 1) {
      letters += part;
      continue;
    }
    if (letters !== '') words.push(letters);
    letters = '';
    words.push(part);
  }
  if (letters !== '') words.push(letters);
  return words;
}

function withoutInnocentWords(word: string): string {
  let out = word;
  for (const innocent of INNOCENT_WORDS) out = out.replaceAll(innocent, ' ');
  return out;
}

/** Checks a piece of player text against a blocklist (the built-in one unless given). */
export function checkBlocklist(text: string, entries?: readonly BlocklistEntry[]): BlocklistResult {
  const compiled = entries === undefined ? COMPILED : compile(entries);
  const words = wordsOf(normalizeForBlocklist(text));
  if (words.length === 0) return { allowed: true };
  const whole = words.join('');
  const searchable = words.map(withoutInnocentWords).join('');
  for (const entry of compiled) {
    const hit =
      entry.match === 'word'
        ? words.some((word) => entry.pattern.test(word)) || entry.pattern.test(whole)
        : entry.pattern.test(searchable.replaceAll(' ', ''));
    if (hit) return { allowed: false, category: entry.category };
  }
  return { allowed: true };
}

/** What to tell the player, naming the category but never the term. */
export function blocklistMessage(category: BlocklistCategory): string {
  return category === 'slur'
    ? 'That contains a slur. Choose something else.'
    : 'That contains a hate term. Choose something else.';
}
