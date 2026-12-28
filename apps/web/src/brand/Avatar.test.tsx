import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, initials } from './Avatar';

describe('the initials Insignia', () => {
  it('takes the first letters of the first two words, or two letters of one word', () => {
    expect(initials('Commander Vale')).toBe('CV');
    expect(initials('vale')).toBe('VA');
    expect(initials('  ada   lovelace  byron ')).toBe('AL');
    expect(initials('X')).toBe('X');
  });

  it('skips emoji and punctuation, keeps other alphabets and digits', () => {
    expect(initials('🚀 Nova')).toBe('NO');
    expect(initials('-- Vale --')).toBe('VA');
    expect(initials('Ünal Örs')).toBe('ÜÖ');
    expect(initials('Ship 7')).toBe('S7');
  });

  it('falls back to a question mark when the name has no letters', () => {
    expect(initials('')).toBe('?');
    expect(initials('🚀🚀')).toBe('?');
  });

  it('is decorative unless labelled', () => {
    const { container, rerender } = render(<Avatar displayName="Commander Vale" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    rerender(<Avatar displayName="Commander Vale" label="Insignia of Commander Vale" />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe('Insignia of Commander Vale');
  });
});
