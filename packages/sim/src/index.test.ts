import { describe, expect, it } from 'vitest';
import { SIM_PACKAGE } from './index.js';

describe('sim package', () => {
  it('exports its name', () => {
    expect(SIM_PACKAGE).toBe('@astral-reach/sim');
  });
});
