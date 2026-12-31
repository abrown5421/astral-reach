// Survey finds (AR-0136; 0054 8h, 0100 S9): seeded things a survey turns up, each an event with a
// hook into the system that deals with it later.
//
// | Find             | Level            | When                                                       | Hook         |
// |------------------|------------------|------------------------------------------------------------|--------------|
// | `anomaly`        | 1 (orbital scan) | the system has an anomaly site; one seeded body shows it   | sites        |
// | `derelict-signs` | 1 (orbital scan) | in the Commander's arrival system, by chance               | derelict E19 |
// | `salvage`        | 2 (detailed)     | always on a ruin site's body; elsewhere by chance          | sites        |
// | `ul-attack`      | 3 (ground)       | on a body with surface life, by chance                     | combat E18   |
//
// Finds roll once per Commander, body and level: when a survey first raises what the Commander
// knows of a body, every level it passes rolls (a ground survey of an unscanned body also rolls the
// orbital and detailed finds). Re-surveying at a level already reached finds nothing new. Injury
// and disease exposure on a landing is the ground survey's `landed` hook (AR-0134).

import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { scatteredSites, type Body } from '../space/index.js';
import { tuning } from '../tuning/index.js';
import { galaxyOf, surveyRng, toolsOf, type SurveyedSystem } from './generation.js';
import { arrivalSystemOf } from './location.js';
import { biosphereOf } from './reveal.js';

export const SURVEY_FIND_KINDS = ['anomaly', 'derelict-signs', 'salvage', 'ul-attack'] as const;
export type SurveyFindKind = (typeof SURVEY_FIND_KINDS)[number];

export interface SurveyFind {
  readonly kind: SurveyFindKind;
  /** The survey level that turned it up. */
  readonly level: 1 | 2 | 3;
  readonly systemId: string;
  readonly bodyId: string;
  /** The site it points to (an anomaly or a ruin), if any. */
  readonly siteId: string | null;
  /** An anomaly's or ruin's kind, if any. */
  readonly variety: string | null;
  /** The readout line. */
  readonly line: string;
}

/** A find's hook result: changes to the state and any events. */
export interface FindOutcome {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
}

export type FindHook = (
  state: GalaxyState,
  commanderId: string,
  find: SurveyFind & { readonly now: number },
) => FindOutcome;

/** What each find calls out to (sites, E18 combat, E19 the derelict). */
export type FindHooks = Readonly<Record<SurveyFindKind, FindHook>>;

const none: FindHook = (state) => ({ state, events: [] });

/** No hooks yet: finds are reported, and their systems pick them up in later epics. */
export const NO_FIND_HOOKS: FindHooks = Object.freeze({
  anomaly: none,
  'derelict-signs': none,
  salvage: none,
  'ul-attack': none,
});

/** What an orbital scan picks up near the derelict (one per body, seeded). */
const DERELICT_TRACES = [
  'flecks of hull alloy in a decaying orbit.',
  'an old transponder echo, too faint to read.',
  'a thin trail of frozen coolant.',
  'a burst of static on an emergency band.',
] as const;

/** Whether a find with this chance rolls up, once per Commander, body, level and kind. */
function rolls(
  state: GalaxyState,
  commanderId: string,
  key: { readonly systemId: string; readonly bodyId: string; readonly level: number },
  kind: SurveyFindKind,
  chance: number,
): boolean {
  const id = `${commanderId}/${key.systemId}/${key.bodyId}/${String(key.level)}/${kind}`;
  return surveyRng(state, 'survey-find', id).nextFloat() < chance;
}

/** The body whose orbital scan picks up the system's anomaly: a seeded pick among its planets. */
export function anomalyWitness(state: GalaxyState, system: SurveyedSystem): string | null {
  const planets = system.bodies.filter((b) => b.parentId === null && b.type !== 'comet');
  if (planets.length === 0) return null;
  return surveyRng(state, 'anomaly-witness', system.system.id).pick(planets).id;
}

/** The finds a survey turns up at one level, in a fixed order. */
export function findsAt(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  level: 1 | 2 | 3,
): SurveyFind[] {
  const chances = tuning.surveying.findChances.value;
  const systemId = system.system.id;
  const designation = system.designations.bodies.get(body.id) ?? body.id;
  const key = { systemId, bodyId: body.id, level };
  const find = (
    kind: SurveyFindKind,
    line: string,
    site: { readonly id: string; readonly variety: string | null } | null = null,
  ): SurveyFind => ({
    kind,
    level,
    systemId,
    bodyId: body.id,
    siteId: site?.id ?? null,
    variety: site?.variety ?? null,
    line,
  });
  const galaxy = galaxyOf(state);
  const sites = scatteredSites(galaxy.seed, toolsOf(state), galaxy.shape, system.system);
  const out: SurveyFind[] = [];

  if (level === 1) {
    const anomaly = sites.find((s) => s.kind === 'anomaly');
    if (anomaly !== undefined && anomalyWitness(state, system) === body.id) {
      out.push(
        find(
          'anomaly',
          `The scan of ${designation} picked up a ${anomaly.variety ?? 'strange'} anomaly nearby.`,
          anomaly,
        ),
      );
    }
  }
  if (
    level === 1 &&
    arrivalSystemOf(state, commanderId) === systemId &&
    rolls(state, commanderId, key, 'derelict-signs', chances.derelictSigns)
  ) {
    const trace = surveyRng(state, 'derelict-trace', `${systemId}/${body.id}`).pick(
      DERELICT_TRACES,
    );
    out.push(find('derelict-signs', `Near ${designation}: ${trace} Something wrecked here.`));
  }
  if (level === 2) {
    const ruin = sites.find((s) => s.kind === 'ruin' && s.bodyId === body.id);
    if (ruin !== undefined) {
      out.push(
        find(
          'salvage',
          `The survey mapped a ${(ruin.variety ?? 'ruin').replace('-', ' ')} on ${designation}, with salvage to recover.`,
          ruin,
        ),
      );
    } else if (rolls(state, commanderId, key, 'salvage', chances.salvage)) {
      out.push(find('salvage', `Scattered debris on ${designation} holds salvage to recover.`));
    }
  }
  if (level === 3) {
    const physics = system.detail.physics.get(body.id);
    const life = physics === undefined ? null : biosphereOf(state, system, body, physics).surface;
    if (life !== null && rolls(state, commanderId, key, 'ul-attack', chances.ulAttack)) {
      out.push(
        find('ul-attack', `Unclassified Life attacked the landing party on ${designation}.`),
      );
    }
  }
  return out;
}

/** The finds for every level a survey raises a body through, from `before` (exclusive) to `after`. */
export function surveyFinds(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  before: number,
  after: 1 | 2 | 3,
): SurveyFind[] {
  const out: SurveyFind[] = [];
  for (let level = before + 1; level <= after; level += 1) {
    out.push(...findsAt(state, commanderId, system, body, level as 1 | 2 | 3));
  }
  return out;
}

/** Calls each find's hook and adds its `survey-find` event. */
export function applyFinds(
  state: GalaxyState,
  commanderId: string,
  finds: readonly SurveyFind[],
  hooks: FindHooks,
  now: number,
): FindOutcome {
  let next = state;
  const events: EventInput[] = [];
  for (const f of finds) {
    events.push({ kind: 'survey-find', data: f });
    const outcome = hooks[f.kind](next, commanderId, { ...f, now });
    next = outcome.state;
    events.push(...outcome.events);
  }
  return { state: next, events };
}
