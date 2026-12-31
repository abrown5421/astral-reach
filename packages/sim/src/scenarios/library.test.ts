// The scenario library check (AR-0046): every file in the repo's `scenarios/` folder must load
// through the runner, expectations included, so a scenario can't silently stop working. The sim
// test target lists `scenarios/` as an input, so `nx affected` runs this when they change.
//
// The files are read with Vitest's `import.meta.glob` (resolved when the test is transformed), so
// the test needs no Node APIs, like the rest of the sim.

import { describe, expect, it } from 'vitest';
import { runScenario } from './runner.js';

declare global {
  interface ImportMeta {
    glob(pattern: string, options: { eager: true; import: 'default' }): Record<string, unknown>;
  }
}

/** Each scenario file's parsed JSON, keyed by its path. */
const FILES = import.meta.glob('../../../../scenarios/*.json', { eager: true, import: 'default' });

/** 2026-01-01T00:00:00Z: any base time works, since scenarios start wherever they're loaded. */
const BASE = 1767225600000;

const fileName = (path: string): string => (path.split('/').pop() as string).replace(/\.json$/, '');

describe('the scenario library', () => {
  const entries = Object.entries(FILES);

  it('has scenarios, including fresh-start', () => {
    expect(entries.map(([path]) => fileName(path))).toContain('fresh-start');
  });

  it.each(entries.map(([path, raw]) => [fileName(path), raw] as const))(
    '%s loads and meets its expectations',
    (name, raw) => {
      const run = runScenario(raw, BASE);
      if (!run.ok) throw new Error(`${name}: ${run.error.message}`);
      expect(run.scenario.name, 'the name matches the file name').toBe(name);
    },
    // Scenarios that survey generate whole systems: slow when every project tests at once.
    30_000,
  );

  it('gives every scenario its own seed (the galaxy ID comes from the seed)', () => {
    const seeds = new Map<string, string>();
    for (const [path, raw] of entries) {
      const seed = (raw as { seed?: unknown }).seed;
      if (typeof seed !== 'string') continue;
      const other = seeds.get(seed);
      expect(other, `${fileName(path)} reuses the seed of ${other}`).toBeUndefined();
      seeds.set(seed, fileName(path));
    }
  });
});
