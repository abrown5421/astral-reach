// Color contrast (AR-0049): the token pairs the UI uses, and the WCAG 2 contrast ratio. The tokens
// themselves live in tokens.css; this reads them from its text, so there is one source of truth.

/** WCAG AA: 4.5 for text, 3 for large text and UI parts (borders, focus rings, icons). */
export const AA_TEXT = 4.5;
export const AA_UI = 3;

export interface ContrastPair {
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

const SURFACES = ['--color-bg-0', '--color-bg-1', '--color-bg-2', '--color-bg-3'];

/** Colors used as text (or icons beside text) on any surface. */
const TEXT_ON_SURFACES = [
  '--color-text',
  '--color-text-muted',
  '--color-accent',
  '--color-danger',
  '--color-warning',
  '--color-success',
  '--color-ari',
  '--color-favor-hated',
  '--color-favor-hostile',
  '--color-favor-unfriendly',
  '--color-favor-neutral',
  '--color-favor-friendly',
  '--color-favor-allied',
  '--color-favor-loved',
];

/** Every pair the UI relies on, with its WCAG AA minimum. */
export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  ...TEXT_ON_SURFACES.flatMap((foreground) =>
    SURFACES.map((background) => ({ foreground, background, minimum: AA_TEXT })),
  ),
  // Text on filled controls (primary and danger buttons).
  ...['--color-accent', '--color-danger', '--color-success', '--color-warning'].map(
    (background) => ({ foreground: '--color-text-on-fill', background, minimum: AA_TEXT }),
  ),
  // Control outlines and the focus ring against the surfaces they sit on.
  ...['--color-border-strong', '--color-focus'].flatMap((foreground) =>
    SURFACES.map((background) => ({ foreground, background, minimum: AA_UI })),
  ),
];

/** The `--color-*` tokens declared as hex colors in a stylesheet's text. */
export function colorTokens(css: string): ReadonlyMap<string, string> {
  const tokens = new Map<string, string>();
  for (const match of css.matchAll(/(--color-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) tokens.set(name, value.toLowerCase());
  }
  return tokens;
}

/** The WCAG 2 contrast ratio of two `#rrggbb` colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
