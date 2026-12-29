import { describe, expect, it } from 'vitest';
import { CURRENT_GENERATOR_VERSION, GENERATORS } from '../generators/index.js';
import {
  formatProblem,
  galaxyProblems,
  PERMANENT_CASES,
  SOLVABILITY_SEEDS,
  WORST_CASE_JUMP_ORE,
} from './index.js';
import { tuning } from '../tuning/index.js';

const result = GENERATORS.generatorFor(CURRENT_GENERATOR_VERSION);
if (!result.ok) throw new Error('no current generator');
const generator = result.generator;

describe('generation solvability (AR-0080)', () => {
  it.each([...SOLVABILITY_SEEDS, ...PERMANENT_CASES])(
    'holds every invariant for seed "%s"',
    (seed) => {
      expect(galaxyProblems(generator, seed).map(formatProblem)).toEqual([]);
    },
    300_000,
  );

  it('sizes residual ore for the worst-case jump', () => {
    expect(tuning.generation.nutrillium.value.residual[0]).toBeGreaterThanOrEqual(
      WORST_CASE_JUMP_ORE,
    );
  });

  it('names the seed and the invariant when one breaks', () => {
    const tight = {
      ...generator,
      space: {
        galaxy: () => {
          throw new Error('no layout fits');
        },
      },
    };
    const problems = galaxyProblems(tight, 'broken-seed');
    expect(problems.map(formatProblem)).toEqual([
      '[seed "broken-seed"] generation: no layout fits',
    ]);
  });
});
