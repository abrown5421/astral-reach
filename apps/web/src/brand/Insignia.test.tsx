import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_INSIGNIA,
  INSIGNIA_COLORS,
  INSIGNIA_PARTS,
  type Insignia as InsigniaData,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { Insignia, paletteColor } from './Insignia';
import { DETAIL_MIN_SIZE, FIELDS, FRAMES, SYMBOLS } from './insignia-parts';

const DRAWINGS = { frame: FRAMES, field: FIELDS, symbol: SYMBOLS } as const;

describe('the Insignia', () => {
  it('has a drawing for every frame, field and symbol in the catalog', () => {
    for (const part of INSIGNIA_PARTS) {
      if (part.layer === 'succession') continue;
      expect(DRAWINGS[part.layer], `${part.layer} ${part.id}`).toHaveProperty(part.id);
    }
  });

  it('renders every part at full size and at the smallest size', () => {
    for (const part of INSIGNIA_PARTS) {
      if (part.layer === 'succession') continue;
      const insignia: InsigniaData = { ...DEFAULT_INSIGNIA, [part.layer]: part.id };
      for (const size of [24, 128]) {
        const { container, unmount } = render(
          <Insignia insignia={insignia} displayName="Nova" size={size} />,
        );
        const svg = container.querySelector('svg');
        expect(svg?.getAttribute(`data-${part.layer}`)).toBe(part.id);
        expect(svg?.getAttribute('width')).toBe(String(size));
        expect(
          svg?.querySelectorAll('path, polygon, circle, ellipse, rect, line, polyline').length,
        ).toBeGreaterThan(2);
        unmount();
      }
    }
  });

  it('paints its colors from palette tokens, never raw values', () => {
    const insignia: InsigniaData = {
      ...DEFAULT_INSIGNIA,
      field: 'hatch',
      colors: {
        field: 'vacuum-900',
        pattern: 'steel-600',
        symbol: 'gold-200',
        edge: 'nutrillium-core',
      },
    };
    const { container } = render(<Insignia insignia={insignia} displayName="Nova" size={128} />);
    const html = container.innerHTML;
    expect(html).toContain('var(--vacuum-900)');
    expect(html).toContain('var(--steel-600)');
    expect(html).toContain('var(--gold-200)');
    expect(html).toContain('var(--nutrillium-core)');
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });

  it('declares every palette color in the tokens', () => {
    const tokens = readFileSync(join(__dirname, '../styles/tokens.css'), 'utf8');
    for (const name of INSIGNIA_COLORS) {
      expect(tokens, name).toContain(`--${name}:`);
      expect(paletteColor(name)).toBe(`var(--${name})`);
    }
  });

  it('drops the field pattern below the detail size', () => {
    const insignia: InsigniaData = { ...DEFAULT_INSIGNIA, frame: 'double-disc', field: 'rings' };
    const count = (size: number) => {
      const { container, unmount } = render(
        <Insignia insignia={insignia} displayName="Nova" size={size} />,
      );
      const n = container.querySelectorAll('circle').length;
      unmount();
      return n;
    };
    expect(count(DETAIL_MIN_SIZE - 1)).toBeLessThan(count(DETAIL_MIN_SIZE));
  });

  it('falls back to the initials form without an Insignia', () => {
    const { container } = render(<Insignia insignia={null} displayName="Commander Vale" />);
    expect(container.textContent).toBe('CV');
  });

  it('is decorative unless labelled', () => {
    const { container, getByRole } = render(
      <>
        <Insignia insignia={DEFAULT_INSIGNIA} displayName="Nova" />
        <Insignia insignia={DEFAULT_INSIGNIA} displayName="Nova" label="Insignia of Nova" />
      </>,
    );
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(getByRole('img', { name: 'Insignia of Nova' })).toBeDefined();
  });

  it('gives each Insignia its own clip path', () => {
    const { container } = render(
      <>
        <Insignia insignia={DEFAULT_INSIGNIA} displayName="A" />
        <Insignia insignia={DEFAULT_INSIGNIA} displayName="B" />
      </>,
    );
    const ids = [...container.querySelectorAll('clipPath')].map((c) => c.id);
    expect(new Set(ids).size).toBe(2);
  });
});
