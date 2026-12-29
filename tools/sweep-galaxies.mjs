// The large generation solvability sweep (AR-0080): grows many galaxies with the current generator
// and checks every invariant in packages/sim/src/space/solvability.ts. Run on demand, for generator
// changes: `npm run sweep:galaxies -- [galaxies] [sampled systems per galaxy]`. Exits 1 on any
// problem, naming the seed and the invariant; add such seeds to PERMANENT_CASES once fixed.
import {
  CURRENT_GENERATOR_VERSION,
  formatProblem,
  galaxyProblems,
  GENERATORS,
} from '@astral-reach/sim';

const count = Number(process.argv[2] ?? 200);
const sample = Number(process.argv[3] ?? 200);
if (!Number.isInteger(count) || count < 1 || !Number.isInteger(sample) || sample < 0) {
  console.error('usage: npm run sweep:galaxies -- [galaxies] [sampled systems per galaxy]');
  process.exit(2);
}
const result = GENERATORS.generatorFor(CURRENT_GENERATOR_VERSION);
if (!result.ok) throw new Error('no current generator');

const started = Date.now();
const problems = [];
for (let i = 0; i < count; i++) {
  const seed = `sweep-${i}`;
  const found = galaxyProblems(result.generator, seed, sample);
  problems.push(...found);
  if ((i + 1) % 10 === 0 || found.length > 0) {
    console.log(`${i + 1}/${count} galaxies, ${problems.length} problems`);
  }
}
const seconds = ((Date.now() - started) / 1000).toFixed(0);
console.log(
  `Generator v${CURRENT_GENERATOR_VERSION}: ${count} galaxies, ${sample} sampled systems each, ${seconds} s.`,
);
for (const p of problems) console.log(formatProblem(p));
console.log(problems.length === 0 ? 'Every invariant held.' : `${problems.length} problems.`);
process.exit(problems.length === 0 ? 0 : 1);
