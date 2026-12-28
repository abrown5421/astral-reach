import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FIELD_SIZE, STARFIELD_SEED, Starfield, starfield } from './Starfield';

describe('starfield', () => {
  it('is the same for the same seed and different for another', () => {
    expect(starfield(STARFIELD_SEED, 50)).toEqual(starfield(STARFIELD_SEED, 50));
    expect(starfield([1, 2, 3, 4], 50)).not.toEqual(starfield(STARFIELD_SEED, 50));
  });

  it('keeps every star inside the field, with a few bright glints', () => {
    const stars = starfield(STARFIELD_SEED, 280);
    expect(stars).toHaveLength(280);
    for (const star of stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThanOrEqual(FIELD_SIZE);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThanOrEqual(FIELD_SIZE);
      expect(star.opacity).toBeGreaterThan(0);
      expect(star.opacity).toBeLessThanOrEqual(1);
    }
    const glints = stars.filter((s) => s.glint).length;
    expect(glints).toBeGreaterThan(0);
    expect(glints).toBeLessThan(30);
  });

  it('draws decoration only, hidden from screen readers', () => {
    const { container } = render(<Starfield count={10} horizon />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelectorAll('circle').length).toBe(10 + 3);
  });
});
