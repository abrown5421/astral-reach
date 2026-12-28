import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Emblem, emblemSource } from './Emblem';

describe('Emblem', () => {
  it('picks the smallest file that stays sharp at twice the size', () => {
    expect(emblemSource(32)).toMatch(/emblem-64/);
    expect(emblemSource(56)).toMatch(/emblem-160/);
    expect(emblemSource(80)).toMatch(/emblem-160/);
    expect(emblemSource(81)).toMatch(/emblem-640/);
  });

  it('is decorative unless it is given a label', () => {
    const { container, rerender } = render(<Emblem size={40} />);
    const img = container.querySelector('img');
    expect(img?.getAttribute('alt')).toBe('');
    expect(img?.getAttribute('aria-hidden')).toBe('true');
    expect(img?.getAttribute('width')).toBe('40');
    rerender(<Emblem size={40} label="Astral Reach" />);
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('Astral Reach');
    expect(container.querySelector('img')?.getAttribute('aria-hidden')).toBeNull();
  });
});
