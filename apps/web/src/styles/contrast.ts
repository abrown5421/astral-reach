// Color contrast (AR-0049, AR-0377): the token pairs the UI uses, and the WCAG 2 contrast ratio. The
// tokens themselves live in tokens.css; this reads them from its text, so there is one source of
// truth.

/** WCAG AA: 4.5 for text, 3 for large text and UI parts (borders, focus rings, icons). */
export const AA_TEXT = 4.5;
export const AA_UI = 3;

export interface ContrastPair {
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

/** Surfaces that text and controls sit on, darkest first. */
const SURFACES = [
  '--color-bg-0',
  '--color-bg-shell',
  '--color-bg-1',
  '--color-bg-elevated',
  '--color-bg-2',
  '--color-bg-3',
];

/** Colors used as text (or icons beside text) on any surface: AA for normal text. */
const TEXT_ON_SURFACES = [
  '--color-text-display',
  '--color-text',
  '--color-text-body',
  '--color-text-muted',
  '--color-text-accent',
  '--color-primary',
  '--color-primary-hover',
  '--color-accent',
  '--color-danger',
  '--color-warning',
  '--color-success',
  '--color-info',
  '--color-ari',
  '--color-nutrillium',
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
  // Tertiary text is for large or nonessential text only.
  ...SURFACES.map((background) => ({
    foreground: '--color-text-tertiary',
    background,
    minimum: AA_UI,
  })),
  // Text on a selected surface.
  ...['--color-text-display', '--color-text'].map((foreground) => ({
    foreground,
    background: '--color-bg-selected',
    minimum: AA_TEXT,
  })),
  // Text on filled controls (silver and signal fills).
  ...[
    '--color-primary',
    '--color-accent',
    '--color-danger',
    '--color-success',
    '--color-warning',
    '--color-info',
  ].map((background) => ({ foreground: '--color-text-on-fill', background, minimum: AA_TEXT })),
  // Exceptional (gold) and dangerous controls.
  { foreground: '--color-accent-bright', background: '--color-bg-accent', minimum: AA_TEXT },
  { foreground: '--color-danger', background: '--color-bg-danger', minimum: AA_TEXT },
  // Control outlines, selection and the focus ring against the surfaces they sit on.
  ...[
    '--color-border-strong',
    '--color-border-active',
    '--color-border-accent',
    '--color-focus',
  ].flatMap((foreground) =>
    SURFACES.map((background) => ({ foreground, background, minimum: AA_UI })),
  ),
];

/**
 * The color tokens declared in a stylesheet's text, each resolved to a `#rrggbb` color: scale
 * tokens are hex values, semantic tokens point at them with `var(--name)`. Tokens whose value
 * isn't a single color (gradients, shadows) are left out.
 */
export function colorTokens(css: string): ReadonlyMap<string, string> {
  const raw = new Map<string, string>();
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) raw.set(name, value.trim());
  }
  const resolve = (name: string, seen: Set<string>): string | undefined => {
    const value = raw.get(name);
    if (value === undefined || seen.has(name)) return undefined;
    if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase();
    const reference = /^var\((--[a-z0-9-]+)\)$/.exec(value)?.[1];
    return reference === undefined ? undefined : resolve(reference, new Set([...seen, name]));
  };
  const tokens = new Map<string, string>();
  for (const name of raw.keys()) {
    const color = resolve(name, new Set());
    if (color !== undefined) tokens.set(name, color);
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
