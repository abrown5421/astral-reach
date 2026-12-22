// AR-0014: proves the API clock lint rule reports every direct clock read in clock.fixture.ts.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const fixture = fileURLToPath(new URL('./clock.fixture.ts', import.meta.url));
const CLOCK_RULES = new Set(['no-restricted-properties', 'no-restricted-syntax']);

describe('API clock lint rule', () => {
  it('reports every direct clock read in the fixture, and nothing else', async () => {
    const eslint = new ESLint({ cwd: root, ignore: false });
    const [result] = await eslint.lintFiles([fixture]);
    const flagged = new Set(
      result.messages.filter((m) => CLOCK_RULES.has(m.ruleId ?? '')).map((m) => m.line),
    );
    const lines = readFileSync(fixture, 'utf8').split('\n');
    const banned = lines.flatMap((line, i) =>
      line.trimEnd().endsWith('// banned') ? [i + 1] : [],
    );
    expect(banned.length).toBe(5);
    const missed = banned.filter((line) => !flagged.has(line)).map((line) => lines[line - 1]);
    expect(missed).toEqual([]);
    const extra = [...flagged]
      .filter((line) => !banned.includes(line))
      .map((line) => lines[line - 1]);
    expect(extra).toEqual([]);
  }, 60_000);

  it('does not flag clock.ts itself', async () => {
    const eslint = new ESLint({ cwd: root });
    const [result] = await eslint.lintFiles(['apps/api/src/clock.ts']);
    expect(result.messages.filter((m) => CLOCK_RULES.has(m.ruleId ?? ''))).toEqual([]);
  }, 60_000);
});
