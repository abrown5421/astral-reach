// Grammar helpers for template text (AR-0064): plurals, "a" or "an", lists, numbers,
// capitalization and possessives. Pure and locale-free, so every server and test renders the same
// words. English only; the game's text is English (0035).

/** Words that start with a vowel letter but a consonant sound ("a unit"), or the reverse ("an hour"). */
const CONSONANT_SOUND = /^(one|once|uni(?!n|mp)|use|usu|uti|ura|euro?|eu|ewe|u[bcfgklrst][aeiou])/i;
const VOWEL_SOUND = /^(hour|honou?r|honest|heir)/i;

/** "a" or "an" for a word, by its sound where the spelling misleads. */
export function article(word: string): 'a' | 'an' {
  const trimmed = word.trimStart();
  if (trimmed === '') return 'a';
  if (VOWEL_SOUND.test(trimmed)) return 'an';
  if (CONSONANT_SOUND.test(trimmed)) return 'a';
  // A number reads by its leading group: "an 8", "an 80", "an 11", "an 18,000", but "a 110".
  const digits = /^\d[\d,]*/.exec(trimmed)?.[0];
  if (digits !== undefined) {
    const plain = digits.replace(/,/g, '');
    const lead = digits.includes(',')
      ? (digits.split(',')[0] ?? '')
      : plain.slice(0, plain.length % 3 || 3);
    return lead.startsWith('8') || lead === '11' || lead === '18' ? 'an' : 'a';
  }
  return /^[aeiou]/i.test(trimmed) ? 'an' : 'a';
}

/** The word with its article: "a ship", "an Enclave". */
export function withArticle(word: string): string {
  return `${article(word)} ${word.trimStart()}`;
}

/** The first letter in upper case; the rest unchanged. */
export function capitalize(text: string): string {
  const [first = '', ...rest] = [...text];
  return first.toUpperCase() + rest.join('');
}

/** A whole number with thousands separators ("12,345"); other numbers to at most 2 decimals ("2.5"). */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error(`Can't format ${String(value)} as a number.`);
  const sign = value < 0 ? '-' : '';
  const rounded = Math.round(Math.abs(value) * 100) / 100;
  const [whole = '0', fraction] = rounded.toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}${grouped}${fraction === undefined ? '' : `.${fraction}`}`;
}

/** The singular word for exactly 1, the plural otherwise ("0 ships", "1 ship", "2 ships"). */
export function noun(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

/** The count and its noun: "1 ship", "12,000 ships". */
export function countOf(count: number, singular: string, plural: string): string {
  return `${formatNumber(count)} ${noun(count, singular, plural)}`;
}

/** A list in prose: "", "A", "A and B", "A, B and C". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`;
}

/**
 * The possessive of a name: "Vale's", and "Kess's" for names ending in s too (Chicago style). A
 * plural noun's possessive ("the Commanders'") is written into the template directly.
 */
export function possessive(name: string): string {
  return name === '' ? '' : `${name}'s`;
}
