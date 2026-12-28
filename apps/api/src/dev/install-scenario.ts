// Installing a scenario in the database (AR-0043, reused by the reset in AR-0045): read the file,
// run it, save its galaxy (replacing the one with the same ID), make or reset a dev account for
// each Commander, and record where the galaxy came from.
//
// It can start the scenario now (a load, which then skips the dev clock to the scenario's end) or
// place it so it ends now (a reset, which leaves the dev clock alone): the runner is deterministic
// and every time in a scenario is relative to its start, so the result is the same galaxy either
// way, shifted in time.

import {
  DEV_CLOCK_MAX_SKIP_MS,
  runScenario,
  type GalaxyState,
  type ScenarioLoadResponse,
  type ScenarioRun,
} from '@astral-reach/sim';
import { ApiError } from '../http/errors.js';
import type { GameRules } from '../game/rules.js';
import type { AccountStore } from '../stores/accounts.js';
import type { DevScenarioStore } from '../stores/dev-scenarios.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { TextStore } from '../stores/texts.js';
import { ensureDevAccount } from './dev-accounts.js';
import type { ScenarioLibrary } from './scenario-library.js';

export interface InstallDeps {
  readonly library: ScenarioLibrary;
  readonly loads: DevScenarioStore;
  readonly galaxies: GalaxyStore<GalaxyState>;
  /** The replaced galaxy's text records go with it (AR-0375). */
  readonly texts: TextStore;
  readonly accounts: AccountStore;
  readonly rules: GameRules;
  readonly termsVersion: string;
}

export interface Installed {
  readonly run: ScenarioRun;
  /** True if a galaxy with this ID existed and was replaced. */
  readonly replaced: boolean;
  readonly commanders: ScenarioLoadResponse['commanders'];
}

/**
 * Installs scenario `name`, starting at `now` (`'starts-now'`) or ending at `now` (`'ends-now'`).
 * Throws the API error to answer with if the file is missing or invalid, or the scenario fails.
 */
export async function installScenario(
  deps: InstallDeps,
  name: string,
  now: number,
  placement: 'starts-now' | 'ends-now',
  /** A reset's galaxy: refuse, before writing anything, if the scenario now builds another one. */
  expectGalaxyId?: string,
): Promise<Installed> {
  const file = await deps.library.read(name);
  if (!file.ok) {
    throw new ApiError(file.problem === 'NOT_FOUND' ? 'NOT_FOUND' : 'VALIDATION', file.message);
  }
  let run = runScenario(file.raw, now, deps.rules);
  if (run.ok && placement === 'ends-now') {
    run = runScenario(file.raw, now - run.skippedMs, deps.rules);
  }
  if (!run.ok) {
    throw new ApiError(
      run.error.code === 'INVALID_SCENARIO' ? 'VALIDATION' : 'RULE_REJECTED',
      run.error.message,
      { scenarioError: run.error.code, step: run.error.step },
    );
  }
  if (run.scenario.name !== name) {
    throw new ApiError(
      'VALIDATION',
      `${name}.json says its name is ${run.scenario.name}; they must match.`,
    );
  }
  if (run.skippedMs > DEV_CLOCK_MAX_SKIP_MS) {
    throw new ApiError('VALIDATION', 'A scenario skips up to 10 real years in total.');
  }

  if (expectGalaxyId !== undefined && run.state.galaxyId !== expectGalaxyId) {
    throw new ApiError(
      'CONFLICT',
      `${name} now builds galaxy ${run.state.galaxyId} (its seed changed); load it instead.`,
    );
  }

  const startedAt = run.state.createdAt;
  const galaxyId = run.state.galaxyId;
  const replaced = (await deps.galaxies.load(galaxyId)).ok;
  await deps.galaxies.overwrite(run.state);
  await deps.texts.deleteGalaxy(galaxyId);
  const commanders: ScenarioLoadResponse['commanders'] = [];
  for (const [label, commanderId] of Object.entries(run.commanders)) {
    const account = await ensureDevAccount(deps.accounts, {
      galaxyId,
      commanderId,
      displayName: `Dev ${label}`,
      now: startedAt,
      termsVersion: deps.termsVersion,
    });
    commanders.push({
      label,
      commanderId,
      accountId: account.accountId,
      displayName: account.displayName ?? '',
    });
  }
  await deps.loads.record({
    schemaVersion: 1,
    galaxyId,
    scenario: name,
    loadedAt: startedAt,
    commanders: commanders.map(({ label, commanderId, accountId }) => ({
      label,
      commanderId,
      accountId,
    })),
  });
  return { run, replaced, commanders };
}
