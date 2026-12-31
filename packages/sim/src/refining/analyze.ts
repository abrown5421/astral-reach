// Analyze results (AR-0158; 0060 R5): Science studies the Commander's recent test batches for a
// behavior and narrows the search. From the best batch so far it marks out a window of steps on
// each setting that holds a peak of that behavior: narrower at higher Science levels, never a
// single point, so the player still has to find it (nothing solves it for them). Where the peak
// sits inside the window is the task's own seeded draw.

import { z } from 'zod';
import { departmentsOf, taskKind, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { behaviorLabel, NutrilliumIdSchema, type NutrilliumId } from '../nutrillium/index.js';
import type { Rng } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { landscapeOf } from './galaxy-landscape.js';
import { REFINERY_SETTINGS, STEPS, type RefinerySetting, type Settings } from './landscape.js';
import { refineryOf } from './test-batch.js';

export const ANALYZE_RESULTS = 'analyze-results';

export const AnalyzeResultsParamsSchema = z.strictObject({
  /** The behavior to look for. */
  target: NutrilliumIdSchema.default('nt-9'),
});

const NUTRILLIUM_ORDER = NutrilliumIdSchema.options;

/** The recorded batches that looked for a behavior, best first by its share. */
function batchesFor(state: GalaxyState, commanderId: string, target: NutrilliumId) {
  const index = NUTRILLIUM_ORDER.indexOf(target);
  return refineryOf(state, commanderId)
    .tests.filter((t) => !t.incident)
    .map((t) => ({ settings: t.settings, share: t.shares[index] ?? 0 }))
    .sort((a, b) => b.share - a.share);
}

/** Why Science can't analyze now, or undefined if it can. */
export function analyzeProblem(
  state: GalaxyState,
  commanderId: string,
  target: NutrilliumId,
): string | undefined {
  const need = tuning.refining.analysis.value.minTests;
  const have = batchesFor(state, commanderId, target).length;
  if (have < need) {
    return `Science needs at least ${String(need)} test batches to analyze (${String(have)} so far).`;
  }
  return undefined;
}

/** A window of `width` steps holding `at`, placed by the draw and kept on the dial. */
function windowAround(at: number, halfWidth: number, rng: Rng): [number, number] {
  const width = 2 * halfWidth + 1;
  const low = Math.min(STEPS - width + 1, Math.max(1, at - rng.nextInt(0, width - 1)));
  return [low, low + width - 1];
}

export type AnalysisWindow = Readonly<Record<RefinerySetting, readonly [number, number]>>;

/** The `analyze-results` task kind: Science narrows the search for a behavior's peak. */
export function analyzeResultsKind(): TaskKind {
  return taskKind({
    id: ANALYZE_RESULTS,
    name: 'Analyze Results',
    lead: 'science',
    params: AnalyzeResultsParamsSchema,
    baseDuration: () => tuning.refining.analysis.value.time,
    check: (state, commanderId, params) => analyzeProblem(state, commanderId, params.target),
    complete: (state, commanderId, task, { rng }) => {
      const { target } = task.params;
      const best = batchesFor(state, commanderId, target)[0];
      if (best === undefined) return { state, readouts: { target, window: null } };
      const level = departmentsOf(state, commanderId)?.science.level ?? 1;
      const widths = tuning.refining.analysis.value.halfWidth;
      const half = widths[Math.min(widths.length, Math.max(1, level)) - 1] ?? 2;
      const distance = (at: Settings) =>
        REFINERY_SETTINGS.reduce((sum, s) => sum + (at[s] - best.settings[s]) ** 2, 0);
      const peak = landscapeOf(state)
        .peaks.filter((p) => p.behavior === target)
        .sort((a, b) => distance(a.at) - distance(b.at))[0];
      if (peak === undefined) return { state, readouts: { target, window: null } };
      const window = Object.fromEntries(
        REFINERY_SETTINGS.map((s) => [s, windowAround(peak.at[s], half, rng)]),
      ) as unknown as AnalysisWindow;
      return {
        state,
        readouts: {
          target,
          best: best.settings,
          bestShare: best.share,
          window,
          summary: `A ${behaviorLabel(target)} peak lies within the marked steps.`,
        },
      };
    },
  });
}
