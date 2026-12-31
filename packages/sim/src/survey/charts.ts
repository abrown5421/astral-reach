// Survey Charts and Signature Profiles (AR-0140; 0100 S5, S6, 0078 98a): the artifacts survey
// work turns into.
//
// - A **Survey Chart** carries what its owner knows about a body: survey level, capability and the
//   deposits struck on their cores (exact amounts, best plots). Each Commander's own chart of a body
//   is made after their first survey of it and revised (a new version) whenever they learn more;
//   copies given to others stay as they were. Receiving one gives the better of the receiver's
//   knowledge and the chart's, and its struck deposits read as exact.
// - A **Signature Profile** is how a material reads on a type of world: earned on the first Core
//   Sample hit for that pair, improved by later hits up to a cap. It lowers scan noise in that
//   material's band on that world type. Signatures are seeded per galaxy (98e), and artifacts live
//   in their galaxy, so profiles help only there.

import { artifactsOf, makeArtifact } from '../artifacts/artifacts.js';
import { SignatureProfilePayloadSchema, SurveyChartPayloadSchema } from '../artifacts/payloads.js';
import { artifactKind, createArtifactRegistry } from '../artifacts/registry.js';
import type { Artifact } from '../artifacts/schema.js';
import type { SignatureProfilePayload, SurveyChartPayload } from '../artifacts/payloads.js';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Body } from '../space/index.js';
import { tuning } from '../tuning/index.js';
import { bandOf, type Plot, type ScanBand, type ScanSource } from './board.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { recordFound, recordSurvey, systemView, updateSystem } from './knowledge.js';
import type { LocationProvider } from './location.js';
import { samplesOf, struckDeposits, type StruckDeposit } from './samples.js';

/** The Survey Chart kind: receiving one merges it into knowledge. */
export const surveyChartKind = artifactKind<SurveyChartPayload>({
  kind: 'survey-chart',
  payload: SurveyChartPayloadSchema,
  title: (p) => `Survey Chart: ${p.designation} (level ${String(p.level)})`,
  received: (state, owner, p) => {
    let next = recordFound(state, owner, p.systemId, [p.bodyId]);
    if (p.level > 0)
      next = recordSurvey(next, owner, p.systemId, p.bodyId, p.level as 1 | 2 | 3, p.capability);
    // A chart shows the system it belongs to, large planets included (0100 S8).
    return updateSystem(next, owner, p.systemId, (s) => ({ ...s, charted: true }));
  },
});

/** The Signature Profile kind: held profiles sharpen scans (no other effect on receipt). */
export const signatureProfileKind = artifactKind<SignatureProfilePayload>({
  kind: 'signature-profile',
  payload: SignatureProfilePayloadSchema,
  title: (p) =>
    `Signature Profile: ${p.material} on ${p.worldType} worlds (${String(p.hits)} ${p.hits === 1 ? 'hit' : 'hits'})`,
});

/** The artifact kinds surveying brings (registered in `ARTIFACT_REGISTRY`). */
export const SURVEY_ARTIFACT_KINDS = [surveyChartKind, signatureProfileKind] as const;
const registry = createArtifactRegistry(SURVEY_ARTIFACT_KINDS);

const chartsOf = (state: GalaxyState, owner: string): Artifact[] =>
  artifactsOf(state, owner).filter((a) => a.kind === 'survey-chart');

const chartFor = (a: Artifact) => a.payload as SurveyChartPayload;

/** The Survey Charts a Commander holds for a body (their own and copies), oldest first. */
export function chartsFor(
  state: GalaxyState,
  owner: string,
  systemId: string,
  bodyId: string,
): Artifact[] {
  return chartsOf(state, owner).filter((a) => {
    const p = chartFor(a);
    return p.systemId === systemId && p.bodyId === bodyId;
  });
}

/** Every deposit a Commander knows exactly on a body: struck themselves or from charts they hold. */
export function knownStruck(
  state: GalaxyState,
  owner: string,
  system: SurveyedSystem,
  body: Body,
): StruckDeposit[] {
  // Own Core Samples first; reading them builds the board, so only when there are some.
  const sampled = samplesOf(state, owner, system.system.id, body.id).length > 0;
  const out = sampled ? [...struckDeposits(state, owner, system, body)] : [];
  for (const chart of chartsFor(state, owner, system.system.id, body.id)) {
    for (const d of chartFor(chart).struck) {
      if (!out.some((o) => o.id === d.id)) out.push({ ...d, bestPlot: { ...d.bestPlot } });
    }
  }
  return out;
}

/** The best plot for an extractor on a deposit, from the Commander's own Core Samples or a chart (E15). */
export function knownBestPlot(
  state: GalaxyState,
  owner: string,
  system: SurveyedSystem,
  body: Body,
  depositId: string,
): Plot | null {
  return knownStruck(state, owner, system, body).find((d) => d.id === depositId)?.bestPlot ?? null;
}

/**
 * Makes or revises a Commander's own Survey Chart of a body from what they know now. Their own
 * chart is revised in place (a new version); copies held by others are separate artifacts and
 * stay as they were. Nothing changes if the chart already says it all.
 */
export function chartBody(
  state: GalaxyState,
  owner: string,
  system: SurveyedSystem,
  body: Body,
  location: LocationProvider,
  now: number,
): GalaxyState {
  const known = systemView(state, owner, system, location).bodies.get(body.id);
  if (known === undefined) return state;
  const own = chartsFor(state, owner, system.system.id, body.id).find(
    (a) => a.source.type === 'made',
  );
  const content = {
    systemId: system.system.id,
    bodyId: body.id,
    designation: system.designations.bodies.get(body.id) ?? body.id,
    level: known.level,
    capability: known.capability,
    struck: knownStruck(state, owner, system, body).map((d) => ({
      ...d,
      bestPlot: { ...d.bestPlot },
    })),
  };
  if (own === undefined) {
    return makeArtifact(state, registry, {
      kind: 'survey-chart',
      owner,
      payload: { ...content, version: 1 },
      activity: 'survey',
      now,
    }).state;
  }
  const before = chartFor(own);
  const { version, ...was } = before;
  if (JSON.stringify(was) === JSON.stringify(content)) return state;
  const revised: Artifact = {
    ...own,
    payload: SurveyChartPayloadSchema.parse({ ...content, version: version + 1 }),
    createdAt: now,
  };
  return { ...state, artifacts: { ...state.artifacts, [own.id]: revised } };
}

/** The survey hook: chart the body after each survey the Commander completes. */
export function chartAfterSurvey(location: LocationProvider) {
  return (
    state: GalaxyState,
    commanderId: string,
    done: { readonly systemId: string; readonly bodyId: string; readonly now: number },
  ): { readonly state: GalaxyState; readonly events: readonly EventInput[] } => {
    const system = surveyedSystem(galaxyOf(state), done.systemId);
    const body = system?.bodies.find((b) => b.id === done.bodyId);
    if (system === undefined || body === undefined) return { state, events: [] };
    return { state: chartBody(state, commanderId, system, body, location, done.now), events: [] };
  };
}

const profilesOf = (state: GalaxyState, owner: string): Artifact[] =>
  artifactsOf(state, owner).filter((a) => a.kind === 'signature-profile');

const profileFor = (a: Artifact) => a.payload as SignatureProfilePayload;

/** How much one profile cuts noise: the first hit, then each later hit, up to the cap. */
export function profileFactor(hits: number): number {
  const p = tuning.surveying.signatureProfile.value;
  const counted = Math.min(Math.max(hits, 1), p.maxHits);
  return p.firstHit * p.perLaterHit ** (counted - 1);
}

/**
 * How much the Commander's Signature Profiles cut a band's noise on a body: the best profile they
 * hold (their own or a copy) for a material in that band on this world type, else 1.
 */
export function signatureNoiseFactor(
  state: GalaxyState,
  commanderId: string,
  band: ScanBand,
  body: Body,
): number {
  let best = 1;
  for (const a of profilesOf(state, commanderId)) {
    const p = profileFor(a);
    if (p.worldType !== body.type || bandOf(p.material) !== band) continue;
    best = Math.min(best, profileFactor(p.hits));
  }
  return best;
}

/**
 * The Core Sample hook: a hit on a deposit's core earns or improves the Commander's own Signature
 * Profile for (material, world type), and revises their Survey Chart.
 */
export function afterCoreHit(location: LocationProvider) {
  return (
    state: GalaxyState,
    commanderId: string,
    hit: {
      readonly system: SurveyedSystem;
      readonly body: Body;
      readonly source: ScanSource;
      readonly now: number;
    },
  ): GalaxyState => {
    const { system, body, source, now } = hit;
    let next = state;
    if (source.material !== null) {
      const material = source.material;
      const own = profilesOf(next, commanderId).find((a) => {
        const p = profileFor(a);
        return a.source.type === 'made' && p.material === material && p.worldType === body.type;
      });
      if (own === undefined) {
        next = makeArtifact(next, registry, {
          kind: 'signature-profile',
          owner: commanderId,
          payload: { material, worldType: body.type, hits: 1 },
          activity: 'core-sample',
          now,
        }).state;
      } else {
        const p = profileFor(own);
        const hits = Math.min(p.hits + 1, tuning.surveying.signatureProfile.value.maxHits);
        if (hits !== p.hits) {
          const revised: Artifact = { ...own, payload: { ...p, hits }, createdAt: now };
          next = { ...next, artifacts: { ...next.artifacts, [own.id]: revised } };
        }
      }
    }
    return chartBody(next, commanderId, system, body, location, now);
  };
}
