// The blocklist check (AR-0034). Blocked samples are stored ROT13-encoded, like the list itself,
// so the repo never shows them in plain text; `decode` turns them back before checking.

import { describe, expect, it } from 'vitest';
import { blocklistMessage, checkBlocklist, normalizeForBlocklist } from './blocklist.js';
import { BLOCKLIST_DATA } from './blocklist.data.js';

/** ROT13, keeping case, digits, accents and other alphabets as they are. */
const decode = (text: string) =>
  text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });

/** Slurs and their evasions: case, digits, spacing, punctuation, stretching, look-alikes, accents. */
const SLURS = [
  'avttre',
  'AVTTRE',
  'A1tt3e',
  'a v t t r e',
  'a.v.t.t.r.e',
  'avvvvttreee',
  'aіttre', // a Cyrillic letter in place of a Latin one
  'kKavttreKk',
  'Pbzznaqre Avttre',
  'snttbg99',
  's4tt0g',
  'fcvp',
  'Fcvpf',
  'p00a',
  'gur pbba',
  'xvxr',
  'ergneq',
  'genaal',
  'a-v-t-t-n',
  'Aíttre',
];

const HATE = [
  'urvy uvgyre',
  'UrvyUvgyre',
  'fvrt_urvy',
  'juvgr cbjre',
  'XXX',
  'Uvgyre',
  'tnf gur wrjf',
  'Uvgyre qvq abguvat jebat',
];

/** Ordinary words and names that contain, or look like, blocked terms. */
const INNOCENT = [
  'Scunthorpe',
  'Niger',
  'Nigeria',
  'snigger',
  'Sniggering at the stars',
  'raccoon',
  'tycoon',
  'cocoon',
  'Coonhound',
  'spice',
  'Spicer',
  'Pakistan',
  'Japan',
  'Japanese',
  'Dagobah',
  'squawk',
  'injunction',
  'chinkapin',
  'retardant',
  'transmission',
  'Fagin',
  'Dyker Heights',
  'heebie jeebies',
  'white powder',
  'Hitchcock',
  'Commander Vale',
  'Nova Prime',
  'Kirkwood',
  'ninja',
  'Captain Spock',
  'Astral Reach',
  'K. K. Lee',
];

describe('checkBlocklist', () => {
  it.each(SLURS.map((s) => [s]))('refuses a slur and its evasions (sample %#)', (encoded) => {
    expect(checkBlocklist(decode(encoded))).toEqual({ allowed: false, category: 'slur' });
  });

  it.each(HATE.map((s) => [s]))('refuses a hate term (sample %#)', (encoded) => {
    expect(checkBlocklist(decode(encoded))).toEqual({ allowed: false, category: 'hate' });
  });

  it.each(INNOCENT.map((s) => [s]))('allows the ordinary text %s', (text) => {
    expect(checkBlocklist(text)).toEqual({ allowed: true });
  });

  it('catches every entry in the list, in plain and stretched form', () => {
    for (const [encoded, category] of BLOCKLIST_DATA) {
      const term = decode(encoded);
      expect(checkBlocklist(term), encoded).toEqual({ allowed: false, category });
      const stretched = term.replace(/[aeiou]/, (v) => v.repeat(3));
      expect(checkBlocklist(stretched.toUpperCase()), encoded).toEqual({
        allowed: false,
        category,
      });
    }
  });

  it('allows empty, spaces-only and symbol-only text', () => {
    for (const text of ['', '   ', '---', '★彡'])
      expect(checkBlocklist(text)).toEqual({ allowed: true });
  });

  it('takes a custom list, given encoded like the data file', () => {
    expect(checkBlocklist('a widget', [['jvqtrg', 'slur', 'word']])).toEqual({
      allowed: false,
      category: 'slur',
    });
    expect(checkBlocklist('widgetry', [['jvqtrg', 'slur', 'word']])).toEqual({ allowed: true });
    expect(checkBlocklist('widgetry', [['jvqtrg', 'hate', 'anywhere']])).toEqual({
      allowed: false,
      category: 'hate',
    });
  });

  it('is deterministic and never echoes the term', () => {
    const text = decode(SLURS[0] ?? '');
    const result = checkBlocklist(text);
    expect(checkBlocklist(text)).toEqual(result);
    expect(JSON.stringify(result)).not.toContain(text);
    expect(blocklistMessage('slur')).not.toContain(text);
  });
});

describe('the data file', () => {
  it('stores every term encoded, as lowercase letters', () => {
    expect(BLOCKLIST_DATA.length).toBeGreaterThan(20);
    for (const [encoded, category, match] of BLOCKLIST_DATA) {
      expect(encoded).toMatch(/^[a-z]+$/);
      expect(['slur', 'hate']).toContain(category);
      expect(['word', 'anywhere']).toContain(match);
    }
    expect(new Set(BLOCKLIST_DATA.map(([e]) => e)).size).toBe(BLOCKLIST_DATA.length);
  });
});

describe('normalizeForBlocklist', () => {
  it('undoes case, accents, swaps and look-alikes, and turns the rest into spaces', () => {
    expect(normalizeForBlocklist('Ñ0v@_Pr1me?')).toBe('nova prime ');
    expect(normalizeForBlocklist('h!')).toBe('hi');
    expect(normalizeForBlocklist('Ζeta\u200bОrion')).toBe(' etaorion');
  });
});
