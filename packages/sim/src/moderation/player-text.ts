// Player-written text (AR-0065; 0035 rules, 0083 65e, 0087): names and notes players write show
// up in templates, views and AI prompts. Two pure steps make that safe:
// - `sanitizePlayerText` cleans text for display and storage: Unicode compatibility forms folded
//   (NFKC), control characters turned to spaces, invisible and format characters removed, markup
//   tags stripped, whitespace collapsed, and the kind's length limit applied. It never changes text
//   that's already clean, and running it twice changes nothing.
// - `quotePlayerTextForPrompt` puts sanitized text in a delimited data field with its delimiter
//   characters escaped, so a prompt treats it as data, never as instructions. The AI layer (E33)
//   uses it for every piece of player text in a prompt.
// `screenPlayerText` sanitizes and then runs the blocklist (AR-0034), in that order, so markup or
// invisible characters can't hide a blocked term.

import { tuning } from '../tuning/index.js';
import {
  blocklistMessage,
  checkBlocklist,
  type BlocklistCategory,
  type BlocklistEntry,
} from './blocklist.js';

/**
 * Each kind of player text and its length limit, in characters. Features add their kinds
 * (Commander, dominion, currency, ship, colony and Process names) with their own limits.
 */
export const PLAYER_TEXT_LIMITS = {
  'display-name': tuning.engine.displayNameMaxLength.value,
  'dev-note': 200,
  'body-name': 32,
} as const satisfies Readonly<Record<string, number>>;
export type PlayerTextKind = keyof typeof PLAYER_TEXT_LIMITS;

/** Control characters (Cc), which become spaces: tabs and line breaks included. */
const CONTROL = /\p{Cc}/gu;
/** Invisible and unusable characters, removed: format (Cf, e.g. zero-width and bidi controls), private use, surrogates, unassigned. */
const INVISIBLE = /[\p{Cf}\p{Co}\p{Cs}\p{Cn}]/gu;
/** Markup: HTML or XML tags and comments. A lone `<` or `>` is text and stays (it's escaped wherever it's shown). */
const MARKUP = /<!--[\s\S]*?-->|<\/?[A-Za-z][^<>]*>/g;
/** Every whitespace run, including Unicode spaces. */
const WHITESPACE = /\s+/gu;

function truncate(text: string, limit: number): string {
  const chars = [...text];
  return chars.length <= limit ? text : chars.slice(0, limit).join('');
}

function cleanOnce(text: string, limit: number): string {
  const folded = text
    .normalize('NFKC')
    .replace(CONTROL, ' ')
    .replace(INVISIBLE, '')
    .replace(MARKUP, ' ')
    .replace(WHITESPACE, ' ')
    .trim();
  return truncate(folded, limit).trim();
}

/** Clean player text for display, storage and templates. Idempotent. */
export function sanitizePlayerText(text: string, kind: PlayerTextKind): string {
  const limit = PLAYER_TEXT_LIMITS[kind];
  // One pass can expose something the next would remove (a tag split by an invisible character,
  // or a sequence that only composes once a character between is gone), so repeat until stable.
  // Each pass after the first only removes characters, so this ends quickly.
  let current = cleanOnce(text, limit);
  for (let pass = 0; pass < 8; pass++) {
    const next = cleanOnce(current, limit);
    if (next === current) return current;
    current = next;
  }
  return current;
}

/** The delimiter element player text is quoted in for prompts. */
export const PLAYER_TEXT_ELEMENT = 'player_text';

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

/**
 * Sanitized player text as a delimited data field for an AI prompt:
 * `<player_text kind="display-name">…</player_text>`, with `&`, `<` and `>` escaped so nothing
 * inside can close the field. The prompt tells the model the field is data (E33).
 */
export function quotePlayerTextForPrompt(text: string, kind: PlayerTextKind): string {
  const escaped = sanitizePlayerText(text, kind).replace(/[&<>]/g, (char) => ESCAPES[char] ?? char);
  return `<${PLAYER_TEXT_ELEMENT} kind="${kind}">${escaped}</${PLAYER_TEXT_ELEMENT}>`;
}

/** Sanitized player text, or why it's refused. */
export type ScreenedPlayerText =
  | { readonly ok: true; readonly text: string }
  | {
      readonly ok: false;
      readonly problem: 'empty' | 'blocked';
      readonly category?: BlocklistCategory;
      readonly message: string;
    };

/** Sanitizes, then checks the blocklist (AR-0034). `entries` replaces the built-in list (tests). */
export function screenPlayerText(
  text: string,
  kind: PlayerTextKind,
  entries?: readonly BlocklistEntry[],
): ScreenedPlayerText {
  const clean = sanitizePlayerText(text, kind);
  if (clean === '') return { ok: false, problem: 'empty', message: 'Write something first.' };
  const checked = checkBlocklist(clean, entries);
  if (!checked.allowed) {
    return {
      ok: false,
      problem: 'blocked',
      category: checked.category,
      message: blocklistMessage(checked.category),
    };
  }
  return { ok: true, text: clean };
}
