// AR-0012: proves the sim purity lint rules report every banned use in purity.fixture.ts.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const fixture = fileURLToPath(new URL('./purity.fixture.ts', import.meta.url));
const PURITY_RULES = new Set([
  'no-restricted-globals',
  'no-restricted-properties',
  'no-restricted-imports',
]);

describe('sim purity lint rules', () => {
  it('report every banned use in the fixture, and nothing else', async () => {
    const eslint = new ESLint({ cwd: root, ignore: false });
    const [result] = await eslint.lintFiles([fixture]);
    const flagged = new Set(
      result.messages.filter((m) => PURITY_RULES.has(m.ruleId ?? '')).map((m) => m.line),
    );
    const lines = readFileSync(fixture, 'utf8').split('\n');
    const banned = lines.flatMap((line, i) =>
      line.trimEnd().endsWith('// banned') ? [i + 1] : [],
    );
    expect(banned.length).toBeGreaterThan(15);
    const missed = banned.filter((line) => !flagged.has(line)).map((line) => lines[line - 1]);
    expect(missed).toEqual([]);
    const extra = [...flagged]
      .filter((line) => !banned.includes(line))
      .map((line) => lines[line - 1]);
    expect(extra).toEqual([]);
  }, 60_000);
});
