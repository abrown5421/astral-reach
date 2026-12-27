import { describe, expect, it } from 'vitest';
import { PATHS, returnPath } from './paths';

describe('returnPath', () => {
  it('returns to a path inside the app', () => {
    expect(returnPath({ from: '/galaxy/galaxy-1?panel=bridge' })).toBe(
      '/galaxy/galaxy-1?panel=bridge',
    );
  });

  it('falls back to my galaxies for anything else', () => {
    for (const state of [
      undefined,
      null,
      'x',
      {},
      { from: 3 },
      { from: 'https://evil.example/' },
      { from: '//evil.example/' },
      { from: '/\\evil.example' },
      { from: 'galaxies' },
      { from: '/sign-in' },
    ]) {
      expect(returnPath(state)).toBe(PATHS.galaxies);
    }
  });
});
