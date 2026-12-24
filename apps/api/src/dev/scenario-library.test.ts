// The file scenario library (AR-0043): read from disk on every call, names checked before they
// become paths.

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fileScenarioLibrary, REPO_SCENARIOS_DIR } from './scenario-library.js';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'scenarios-'));
  await writeFile(join(dir, 'good-one.json'), '{"name":"good-one"}');
  await writeFile(join(dir, 'bad-json.json'), '{ nope');
  await writeFile(join(dir, 'Not_A_Name.json'), '{}');
  await writeFile(join(dir, 'README.md'), '# not a scenario');
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('fileScenarioLibrary', () => {
  it('lists the .json files whose names pass the name rule, sorted', async () => {
    expect(await fileScenarioLibrary(dir).list()).toEqual(['bad-json', 'good-one']);
  });

  it('reads and parses a file, every time from disk', async () => {
    const library = fileScenarioLibrary(dir);
    expect(await library.read('good-one')).toEqual({ ok: true, raw: { name: 'good-one' } });
    await writeFile(join(dir, 'good-one.json'), '{"name":"edited"}');
    expect(await library.read('good-one')).toEqual({ ok: true, raw: { name: 'edited' } });
  });

  it('reports invalid JSON and missing files', async () => {
    const library = fileScenarioLibrary(dir);
    expect(await library.read('bad-json')).toMatchObject({ ok: false, problem: 'INVALID_JSON' });
    expect(await library.read('missing')).toMatchObject({ ok: false, problem: 'NOT_FOUND' });
  });

  it('never turns a name outside the rule into a path', async () => {
    const library = fileScenarioLibrary(dir);
    for (const name of ['../good-one', 'Not_A_Name', '..%2Fgood-one', '']) {
      expect(await library.read(name)).toMatchObject({ ok: false, problem: 'NOT_FOUND' });
    }
  });

  it('lists nothing for a folder that does not exist', async () => {
    expect(await fileScenarioLibrary(join(dir, 'nowhere')).list()).toEqual([]);
  });

  it("points at the repo's scenarios folder by default", async () => {
    expect(await fileScenarioLibrary(REPO_SCENARIOS_DIR).list()).toContain('fresh-start');
  });
});
