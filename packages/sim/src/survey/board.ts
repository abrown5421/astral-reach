// The scan board (AR-0138; 0078 98a, 0100 S4): the hidden layout a scan-point puzzle reads.
//
// Plots (0070) aren't built yet (E21), so the board is a seeded grid of plots, each belonging to
// one of the body's regions (a Voronoi map from one seeded plot per region). On it lie the sources
// scans pick up, each in a **band**:
//
// - **veins:** the body's largest region deposits (the ones the puzzle covers), each with a core
//   plot inside its region, a length, a width and a direction;
// - **hidden sources** the baseline survey misses: hidden seams (metals), small rare deposits and
//   anomalies (exotic);
// - **life:** on a world with surface life, its hotspots (biological).
//
// A source's signal falls off with distance from its core, stretched along its direction. The
// board is the same for every Commander (it is the body's), worked out from the seed and never
// stored; only scan results are (`scans.ts`).

import type { GalaxyState } from '../galaxy/index.js';
import { BIOSPHERE_RICHNESS } from '../life/index.js';
import type { Body, Deposit } from '../space/index.js';
import { NUTRILLIUM_ORE } from '../space/index.js';
import { tuning } from '../tuning/index.js';
import { surveyRng, type SurveyedSystem } from './generation.js';
import { biosphereOf } from './reveal.js';
import type { ScanBand } from './scan-schema.js';

export { SCAN_BANDS, type ScanBand } from './scan-schema.js';

const VOLATILES = new Set([
  'water-ice',
  'hydrogen',
  'helium-3',
  'nitrogen',
  'methane',
  'ammonia',
  'carbon-dioxide',
  'argon',
  'hydrocarbon-tar',
]);
const EXOTIC = new Set([
  'lumenite',
  'hadalite',
  'nullstone',
  'phase-ice',
  'zephyrium',
  NUTRILLIUM_ORE,
]);

/** The band a material reads in: gases, ices and tar are volatiles; invented materials and Nutrillium ore are exotic; the rest (ores, minerals, rock) are metals. */
export function bandOf(material: string): Exclude<ScanBand, 'biological'> {
  if (VOLATILES.has(material)) return 'volatiles';
  if (EXOTIC.has(material)) return 'exotic';
  return 'metals';
}

export const HIDDEN_SOURCE_KINDS = ['hidden-seam', 'trace-deposit', 'anomaly'] as const;

/** What a small rare deposit the baseline misses can be (the invented materials). */
const TRACE_MATERIALS = ['lumenite', 'hadalite', 'nullstone', 'phase-ice', 'zephyrium'] as const;
export type HiddenSourceKind = (typeof HIDDEN_SOURCE_KINDS)[number];

export interface Plot {
  readonly x: number;
  readonly y: number;
}

export interface ScanSource {
  /** A covered deposit's ID (`d3`), `hidden-<n>` or `life-<n>`. */
  readonly id: string;
  readonly kind: 'vein' | HiddenSourceKind | 'life';
  readonly band: ScanBand;
  /** A vein's deposit; null for the rest. */
  readonly deposit: Deposit | null;
  /** What a deposit source holds and how much (kg); null for anomalies and life. */
  readonly material: string | null;
  readonly amount: number | null;
  readonly regionId: string;
  readonly core: Plot;
  /** How far the signal reaches along its direction and across it, in plots. */
  readonly length: number;
  readonly width: number;
  /** Its direction, in radians from the x axis (0 to π). */
  readonly angle: number;
  /** Its signal at the core: the strongest vein reads 100. */
  readonly strength: number;
}

export interface ScanBoard {
  readonly columns: number;
  readonly rows: number;
  /** Each plot's region ID, row by row (`y * columns + x`). */
  readonly regions: readonly string[];
  readonly sources: readonly ScanSource[];
  /** The veins the puzzle covers (the sources that are deposits). */
  readonly veins: readonly ScanSource[];
}

const range = (rng: { nextFloat(): number }, [low, high]: readonly [number, number]) =>
  low + rng.nextFloat() * (high - low);

/** Whether a plot lies on the board. */
export function onBoard(board: Pick<ScanBoard, 'columns' | 'rows'>, plot: Plot): boolean {
  return (
    Number.isInteger(plot.x) &&
    Number.isInteger(plot.y) &&
    plot.x >= 0 &&
    plot.y >= 0 &&
    plot.x < board.columns &&
    plot.y < board.rows
  );
}

/** The region a plot belongs to. */
export function regionAt(board: ScanBoard, plot: Plot): string | undefined {
  return board.regions[plot.y * board.columns + plot.x];
}

/** The body's scan board, or undefined for a body without regions (gas giants, belts). */
export function scanBoard(
  state: GalaxyState,
  system: SurveyedSystem,
  body: Body,
): ScanBoard | undefined {
  const detail = system.bodyDetail(body.id);
  const regionList = detail?.regions.regions ?? [];
  if (detail === undefined || regionList.length === 0) return undefined;
  const t = tuning.surveying.scanBoard.value;
  const { columns, rows } = t;
  const plotCount = columns * rows;
  const rng = surveyRng(state, 'scan-board', `${system.system.id}/${body.id}`);

  // One seeded plot per region, then every plot joins the nearest (ties to the earlier region).
  const order = rng.shuffle([...Array(plotCount).keys()]);
  const seeds = regionList.slice(0, plotCount).map((r, i) => ({
    id: r.id,
    x: (order[i] as number) % columns,
    y: Math.floor((order[i] as number) / columns),
  }));
  const regions: string[] = [];
  for (let i = 0; i < plotCount; i += 1) {
    const x = i % columns;
    const y = Math.floor(i / columns);
    let best = seeds[0] as (typeof seeds)[number];
    let bestDistance = Infinity;
    for (const s of seeds) {
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestDistance) {
        best = s;
        bestDistance = d;
      }
    }
    regions.push(best.id);
  }
  const plotsOf = (regionId: string): Plot[] =>
    regions.flatMap((r, i) =>
      r === regionId ? [{ x: i % columns, y: Math.floor(i / columns) }] : [],
    );
  // Each deposit source gets a core plot of its own, so every core can be sampled (0100 S4): a
  // free plot in its region, else the free plot nearest a seeded one there.
  const taken = new Set<number>();
  const coreFor = (regionId: string, own: boolean): Plot => {
    const picked = rng.pick(plotsOf(regionId));
    if (!own) return picked;
    const free = plotsOf(regionId).filter((p) => !taken.has(p.y * columns + p.x));
    const core =
      free.length > 0
        ? (free[Math.floor(rng.nextFloat() * free.length)] as Plot)
        : ([...Array(plotCount).keys()]
            .filter((i) => !taken.has(i))
            .map((i) => ({ x: i % columns, y: Math.floor(i / columns) }))
            .sort(
              (a, b) =>
                (a.x - picked.x) ** 2 +
                (a.y - picked.y) ** 2 -
                (b.x - picked.x) ** 2 -
                (b.y - picked.y) ** 2,
            )[0] ?? picked);
    taken.add(core.y * columns + core.x);
    return core;
  };
  const source = (
    fields: Omit<ScanSource, 'core' | 'length' | 'width' | 'angle'>,
    size: { readonly length: readonly [number, number]; readonly width: readonly [number, number] },
  ): ScanSource => {
    const core = coreFor(fields.regionId, fields.material !== null);
    return {
      ...fields,
      core,
      length: range(rng, size.length),
      width: range(rng, size.width),
      angle: rng.nextFloat() * Math.PI,
    };
  };

  // Veins: the largest region deposits, the strongest reading 100.
  const covered = detail.deposits
    .filter((d) => d.place.kind === 'region')
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id))
    .slice(0, t.coveredVeins);
  const largest = covered[0]?.amount ?? 1;
  const veins = covered.map((d) =>
    source(
      {
        id: d.id,
        kind: 'vein',
        band: bandOf(d.material),
        deposit: d,
        material: d.material,
        amount: d.amount,
        regionId: d.place.kind === 'region' ? d.place.regionId : (regionList[0]?.id ?? ''),
        strength: Math.max(t.minimumVeinStrength, 100 * Math.sqrt(d.amount / largest)),
      },
      t.veinSize,
    ),
  );

  // Hidden sources the baseline misses. A hidden seam is fresh face on one of the body's metal
  // deposits (0073), a share of its size; with none to extend, it is a small rare deposit instead.
  const metals = detail.deposits.filter(
    (d) => d.place.kind === 'region' && bandOf(d.material) === 'metals',
  );
  const hidden: ScanSource[] = [];
  for (let n = 0; n < t.hiddenSources.slots; n += 1) {
    const roll = rng.nextFloat();
    const drawn = rng.pick(HIDDEN_SOURCE_KINDS);
    const region = rng.pick(regionList);
    const parent = metals.length === 0 ? undefined : rng.pick(metals);
    const share = range(rng, t.hiddenSources.seamShare);
    const trace = rng.pick(TRACE_MATERIALS);
    const traceAmount = range(rng, t.hiddenSources.traceAmount);
    const strength = range(rng, t.hiddenSources.strength);
    if (roll >= t.hiddenSources.chance) continue;
    const kind = drawn === 'hidden-seam' && parent === undefined ? 'trace-deposit' : drawn;
    const seam = kind === 'hidden-seam' && parent !== undefined;
    hidden.push(
      source(
        {
          id: `hidden-${String(n + 1)}`,
          kind,
          band: kind === 'hidden-seam' ? 'metals' : 'exotic',
          deposit: null,
          material: seam ? parent.material : kind === 'trace-deposit' ? trace : null,
          amount: seam
            ? Math.round(parent.amount * share)
            : kind === 'trace-deposit'
              ? Math.round(traceAmount)
              : null,
          regionId: seam && parent.place.kind === 'region' ? parent.place.regionId : region.id,
          strength,
        },
        t.hiddenSources.size,
      ),
    );
  }

  // Life hotspots, stronger on richer worlds.
  const life: ScanSource[] = [];
  const physics = system.detail.physics.get(body.id);
  const surface = physics === undefined ? null : biosphereOf(state, system, body, physics).surface;
  if (surface !== null) {
    const richness = BIOSPHERE_RICHNESS.indexOf(surface.richness) + 1;
    const strength = (100 * richness) / BIOSPHERE_RICHNESS.length;
    const count = Math.min(t.lifeHotspots, regionList.length);
    const picked = rng.shuffle([...regionList]).slice(0, count);
    picked.forEach((region, i) =>
      life.push(
        source(
          {
            id: `life-${String(i + 1)}`,
            kind: 'life',
            band: 'biological',
            deposit: null,
            material: null,
            amount: null,
            regionId: region.id,
            strength,
          },
          t.veinSize,
        ),
      ),
    );
  }

  return { columns, rows, regions, sources: [...veins, ...hidden, ...life], veins };
}

/** A source's signal at a plot, without noise: strongest at the core, falling off with distance. */
export function sourceSignal(source: ScanSource, plot: Plot): number {
  const dx = plot.x - source.core.x;
  const dy = plot.y - source.core.y;
  const along = dx * Math.cos(source.angle) + dy * Math.sin(source.angle);
  const across = -dx * Math.sin(source.angle) + dy * Math.cos(source.angle);
  const d2 = (along / source.length) ** 2 + (across / source.width) ** 2;
  return source.strength * Math.exp(-d2 / 2);
}

/** The signal in a band at a plot, without noise: every source in the band adds to it. */
export function bandSignal(board: ScanBoard, band: ScanBand, plot: Plot): number {
  return board.sources
    .filter((s) => s.band === band)
    .reduce((sum, s) => sum + sourceSignal(s, plot), 0);
}

/** Scan points one survey level grants on a body: enough for a scan and a Core Sample per vein. */
export function budgetPerSurvey(veins: number): number {
  const b = tuning.surveying.scanBudget.value;
  return Math.min(b.max, Math.max(b.min, b.perVein * veins + b.extra));
}
