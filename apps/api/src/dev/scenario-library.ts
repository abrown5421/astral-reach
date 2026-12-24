// The scenario library (AR-0043): the scenario files in the repo's `scenarios/` folder (AR-0046),
// read from disk on every request, never cached, so an edited file loads at once.
//
// Only names that pass the scenario name rule (lowercase words joined by hyphens) are ever turned
// into paths, so a request can't reach outside the folder.

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ScenarioNameSchema } from '@astral-reach/sim';

/** The repo's `scenarios/` folder (this file sits at `apps/api/{src,dist}/dev/`). */
export const REPO_SCENARIOS_DIR = fileURLToPath(new URL('../../../../scenarios/', import.meta.url));

export type ScenarioRead =
  | { readonly ok: true; readonly raw: unknown }
  | {
      readonly ok: false;
      readonly problem: 'NOT_FOUND' | 'INVALID_JSON';
      readonly message: string;
    };

export interface ScenarioLibrary {
  /** The scenario names, sorted. */
  list(): Promise<string[]>;
  /** A scenario file's parsed JSON. */
  read(name: string): Promise<ScenarioRead>;
}

/** The scenario files in `dir`: each `<name>.json` whose name passes the name rule. */
export function fileScenarioLibrary(dir: string): ScenarioLibrary {
  return {
    async list() {
      const files = await readdir(dir).catch(() => [] as string[]);
      return files
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.slice(0, -'.json'.length))
        .filter((name) => ScenarioNameSchema.safeParse(name).success)
        .sort();
    },
    async read(name) {
      if (!ScenarioNameSchema.safeParse(name).success) {
        return { ok: false, problem: 'NOT_FOUND', message: `No scenario named ${name}.` };
      }
      let text: string;
      try {
        text = await readFile(join(dir, `${name}.json`), 'utf8');
      } catch {
        return { ok: false, problem: 'NOT_FOUND', message: `No scenario named ${name}.` };
      }
      try {
        return { ok: true, raw: JSON.parse(text) as unknown };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          problem: 'INVALID_JSON',
          message: `${name}.json isn't valid JSON: ${reason}`,
        };
      }
    },
  };
}

/** Scenarios held in memory, keyed by name (tests): each value is the file's parsed JSON. */
export function memoryScenarioLibrary(files: Readonly<Record<string, unknown>>): ScenarioLibrary {
  return {
    list: () => Promise.resolve(Object.keys(files).sort()),
    read: (name) =>
      Promise.resolve(
        Object.hasOwn(files, name)
          ? { ok: true, raw: structuredClone(files[name]) }
          : { ok: false, problem: 'NOT_FOUND', message: `No scenario named ${name}.` },
      ),
  };
}
