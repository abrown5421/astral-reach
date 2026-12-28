// Guards the design tokens (AR-0049): WCAG AA contrast over every declared pair, no raw colors in
// components, focus never removed, and reduced motion honored.
import { describe, expect, it } from 'vitest';
import { CONTRAST_PAIRS, colorTokens, contrastRatio } from './contrast';
import fontsCss from './fonts.css?raw';
import globalCss from './global.css?raw';
import tokensCss from './tokens.css?raw';

const tokens = colorTokens(tokensCss);

const componentStyles = import.meta.glob<string>(['../**/*.module.css'], {
  eager: true,
  query: '?raw',
  import: 'default',
});
const componentCode = import.meta.glob<string>(['../**/*.tsx', '!../**/*.test.tsx'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|lab|lch)\(/;
const NAMED_COLOR =
  /(?:^|[\s:])(?:white|black|red|green|blue|yellow|orange|purple|gray|grey)(?:[\s;!]|$)/;

describe('design tokens', () => {
  it.each(CONTRAST_PAIRS.map((p) => [p.foreground, p.background, p.minimum] as const))(
    '%s on %s meets %s:1',
    (foreground, background, minimum) => {
      const fg = tokens.get(foreground);
      const bg = tokens.get(background);
      expect(fg, `${foreground} is declared`).toBeDefined();
      expect(bg, `${background} is declared`).toBeDefined();
      expect(contrastRatio(fg ?? '', bg ?? '')).toBeGreaterThanOrEqual(minimum);
    },
  );

  it('resolves semantic tokens through the scales they point at', () => {
    const css = `:root {
      --steel-300: #A8B7C5;
      --color-primary: var(--steel-300);
      --color-link: var(--color-primary); /* a comment; with punctuation */
      --color-loop: var(--color-loop);
      --gradient-x: linear-gradient(#000000, #ffffff);
    }`;
    expect(Object.fromEntries(colorTokens(css))).toEqual({
      '--steel-300': '#a8b7c5',
      '--color-primary': '#a8b7c5',
      '--color-link': '#a8b7c5',
    });
  });

  it('declares the Cold Steel anchors (0118)', () => {
    expect(tokens.get('--color-primary')).toBe('#a8b7c5');
    expect(tokens.get('--color-accent')).toBe('#d1b777');
    expect(tokens.get('--color-bg-0')).toBe('#080b10');
    expect(tokens.get('--color-ari')).toBe(tokens.get('--gold-300'));
  });

  it('loads every font face from the app itself', () => {
    const faces = [...fontsCss.matchAll(/font-family:\s*'([^']+)'/g)].map((m) => m[1]);
    expect(faces).toEqual(['Orbitron', 'Oxanium', 'IBM Plex Sans', 'IBM Plex Mono']);
    expect(fontsCss).not.toMatch(/https?:/);
    expect(stripComments(fontsCss).match(/font-display:\s*swap/g)).toHaveLength(4);
  });

  it('gives pre-game pages one column: the frame sets it and the pages fill it (AR-0382)', () => {
    const frame = componentStyles['../frame/Frame.module.css'] ?? '';
    const account = componentStyles['../account/AccountPage.module.css'] ?? '';
    expect(frame).toMatch(/max-width: var\(--width-page\)/);
    expect([...account.matchAll(/max-width: ([^;]+);/g)].map((m) => m[1])).toEqual([
      'var(--width-field)',
    ]);
  });

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#123456', '#123456')).toBe(1);
  });

  it('keeps raw colors out of component styles and code', () => {
    const offenders = [...Object.entries(componentStyles), ...Object.entries(componentCode)]
      .filter(
        ([, text]) => RAW_COLOR.test(stripComments(text)) || NAMED_COLOR.test(stripComments(text)),
      )
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('never removes the focus outline in component styles', () => {
    const offenders = Object.entries(componentStyles)
      .filter(([, css]) => /outline\s*:\s*(?:none|0)\b/.test(css))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('shows focus everywhere', () => {
    expect(globalCss).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*var\(--focus-ring-width\) solid var\(--color-focus\)/,
    );
  });

  it('turns motion off when reduced motion is asked for', () => {
    const reduced = globalCss.slice(globalCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('--duration-normal: 0ms');
    expect(reduced).toMatch(/animation-duration: 0\.01ms !important/);
    expect(reduced).toMatch(/transition-duration: 0\.01ms !important/);
  });
});

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}
