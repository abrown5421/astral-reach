// Consumable boosts from the lower behaviors (AR-0147; 0102 N1, N2, N4): small bonuses woven into
// other systems, each over a baseline that works without it (design rule 11: no boost is ever
// required). Each entry names its behavior, the systems it serves, the task kinds it can attach to
// today, its effect and its catch. Systems built in later epics fill in their task kinds as they
// land; until then those entries are data only. The amounts and effect sizes are tuning (Q119).

import { z } from 'zod';
import type { TaskInput } from '../departments/index.js';
import type { InternalFactionType } from '../favor/index.js';
import { tuning } from '../tuning/index.js';
import type { NutrilliumId } from './behaviors.js';

export const BOOST_IDS = [
  'flash-blasting-charge',
  'flash-flare',
  'flash-celebration',
  'static-surge-cell',
  'static-emp-charge',
  'bloom-fertilizer',
  'bloom-field-medicine',
  'bloom-culture-accelerant',
  'echo-scan-tuning',
  'echo-probe-tuning',
  'anchor-lining',
  'anchor-stabilizer',
  'anchor-upkeep',
] as const;
export const BoostIdSchema = z.enum(BOOST_IDS);
export type BoostId = z.infer<typeof BoostIdSchema>;

/** The game systems boosts serve. */
export type BoostSystem =
  | 'mining'
  | 'distress-beacons'
  | 'prosperity'
  | 'emergency-repair'
  | 'power'
  | 'combat'
  | 'farming'
  | 'medicine'
  | 'genetics'
  | 'surveying'
  | 'fold-currents'
  | 'containment'
  | 'routes'
  | 'translocator';

export interface Boost {
  readonly id: BoostId;
  /** Shown to the Commander (glossary terms where there are any: Surge Cell, EMP Charge). */
  readonly name: string;
  readonly behavior: NutrilliumId;
  readonly systems: readonly BoostSystem[];
  /** The epic that builds the systems it serves (where it does nothing yet). */
  readonly epic: string;
  /** The task kinds it can attach to now; empty until its system lands. */
  readonly taskKinds: readonly string[];
  /** What it does. */
  readonly effect: string;
  /** Its catch (0102 N2), or null. */
  readonly risk: string | null;
}

export const ECHO_SCAN_TUNING = 'echo-scan-tuning' satisfies BoostId;
export const ANCHOR_LINING = 'anchor-lining' satisfies BoostId;
export const LINE_CONTAINMENT = 'line-containment';

export const BOOSTS: readonly Boost[] = Object.freeze([
  {
    id: 'flash-blasting-charge',
    name: 'Blasting Charge',
    behavior: 'nt-1',
    systems: ['mining'],
    epic: 'E15',
    taskKinds: [],
    effect: 'A small mining yield or speed bonus.',
    risk: 'Flash is the most incident-prone behavior.',
  },
  {
    id: 'flash-flare',
    name: 'Flare',
    behavior: 'nt-1',
    systems: ['distress-beacons'],
    epic: 'E31',
    taskKinds: [],
    effect: 'Extends a distress beacon’s range.',
    risk: 'Flash is the most incident-prone behavior.',
  },
  {
    id: 'flash-celebration',
    name: 'Celebration',
    behavior: 'nt-1',
    systems: ['prosperity'],
    epic: 'E20',
    taskKinds: [],
    effect: 'A small one-time Prosperity bump.',
    risk: 'Flash is the most incident-prone behavior.',
  },
  {
    id: 'static-surge-cell',
    name: 'Surge Cell',
    behavior: 'nt-2',
    systems: ['emergency-repair', 'power'],
    epic: 'E17, E21',
    taskKinds: [],
    effect: 'Speeds an emergency repair or covers a power shortfall for a while.',
    risk: 'Static discharges on its own.',
  },
  {
    id: 'static-emp-charge',
    name: 'EMP Charge',
    behavior: 'nt-2',
    systems: ['combat'],
    epic: 'E18',
    taskKinds: [],
    effect: 'Counters Drone Squads and Drone Wings; a small edge for combat hacking.',
    risk: 'Static discharges on its own.',
  },
  {
    id: 'bloom-fertilizer',
    name: 'Fertilizer',
    behavior: 'nt-3',
    systems: ['farming'],
    epic: 'E21',
    taskKinds: [],
    effect: 'A temporary farm yield boost.',
    risk: 'Crop flaws (mutation).',
  },
  {
    id: 'bloom-field-medicine',
    name: 'Field Medicine',
    behavior: 'nt-3',
    systems: ['medicine'],
    epic: 'E16',
    taskKinds: ['treat-injuries'],
    effect: 'Faster healing of injuries; a better Medpac.',
    risk: 'Side effects (mutation); the Remembrance dislikes Bloom used on people.',
  },
  {
    id: 'bloom-culture-accelerant',
    name: 'Culture Accelerant',
    behavior: 'nt-3',
    systems: ['genetics'],
    epic: 'E32',
    taskKinds: [],
    effect: 'Faster Genetics test cultures.',
    risk: 'Mutation in the cultures.',
  },
  {
    id: 'echo-scan-tuning',
    name: 'Scan Tuning',
    behavior: 'nt-4',
    systems: ['surveying'],
    epic: 'E13',
    taskKinds: ['place-scan'],
    effect: 'Less noise on an exotic-band Scan Point (Nutrillium ore and anomalies).',
    risk: 'Echo’s readings drift.',
  },
  {
    id: 'echo-probe-tuning',
    name: 'Probe Tuning',
    behavior: 'nt-4',
    systems: ['fold-currents'],
    epic: 'E22',
    taskKinds: [],
    effect: 'Cheaper fold-current probe readouts.',
    risk: 'Echo’s readings drift.',
  },
  {
    id: 'anchor-lining',
    name: 'Containment Lining',
    behavior: 'nt-6',
    systems: ['containment'],
    epic: 'E14',
    taskKinds: [LINE_CONTAINMENT],
    effect: 'More containment for unstable Nutrillium, until the lining wears out.',
    risk: 'Anchor slowly loses strength and needs replacing.',
  },
  {
    id: 'anchor-stabilizer',
    name: 'Stabilizer',
    behavior: 'nt-6',
    systems: ['routes'],
    epic: 'E22',
    taskKinds: [],
    effect: 'Slightly lowers a Route’s misjump risk.',
    risk: 'Anchor slowly loses strength and needs replacing.',
  },
  {
    id: 'anchor-upkeep',
    name: 'Translocator Anchor Upkeep',
    behavior: 'nt-6',
    systems: ['translocator'],
    epic: 'E22',
    taskKinds: [],
    effect: 'Keeps a Translocator Anchor working (upkeep, not a bonus).',
    risk: null,
  },
] satisfies Boost[]);

export function boostOf(id: BoostId): Boost {
  return BOOSTS.find((b) => b.id === id) as Boost;
}

/** The NT a boost uses, in kg (Q119). */
export function boostAmount(id: BoostId): number {
  return tuning.nutrillium.boosts.value[id].kg;
}

/** The boost's NT as a task input: taken when the task starts, given back if it's cancelled. */
export function boostInput(id: BoostId): TaskInput {
  return { kind: 'nutrillium', id: boostOf(id).behavior, amount: boostAmount(id) };
}

/** Why a boost can't attach to a task kind, or undefined if it can. */
export function boostProblem(id: BoostId, taskKind: string): string | undefined {
  const boost = boostOf(id);
  return boost.taskKinds.includes(taskKind)
    ? undefined
    : `${boost.name} doesn't apply to this task.`;
}

/** How internal factions see a use of Nutrillium (0102 N4), as data for their reactions (AR-0121). */
export interface NutrilliumFactionHook {
  readonly faction: InternalFactionType;
  readonly stance: 'pleased' | 'displeased';
  /** What they react to. */
  readonly use: 'bloom-on-people' | 'flash-for-mining' | 'rift-stockpile' | 'echo-research';
  /** The boosts that count as that use; none for stockpiles and research. */
  readonly boosts: readonly BoostId[];
}

export const NUTRILLIUM_FACTION_HOOKS: readonly NutrilliumFactionHook[] = Object.freeze([
  {
    faction: 'remembrance',
    stance: 'displeased',
    use: 'bloom-on-people',
    boosts: ['bloom-field-medicine'],
  },
  {
    faction: 'guilds',
    stance: 'pleased',
    use: 'flash-for-mining',
    boosts: ['flash-blasting-charge'],
  },
  { faction: 'guard', stance: 'pleased', use: 'rift-stockpile', boosts: [] },
  { faction: 'academy', stance: 'pleased', use: 'echo-research', boosts: [] },
] satisfies NutrilliumFactionHook[]);
