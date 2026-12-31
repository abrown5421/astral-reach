// Survey Charts and Signature Profiles (AR-0140; 0100 S5, S6): applying a chart gives the better
// knowledge, profiles are earned on first hits and lower noise, and they cap.
import { describe, expect, it } from 'vitest';
import { artifactsOf, copyArtifact } from '../artifacts/artifacts.js';
import { ARTIFACT_REGISTRY } from '../artifacts/game.js';
import type { SignatureProfilePayload, SurveyChartPayload } from '../artifacts/payloads.js';
import type { GalaxyState } from '../galaxy/index.js';
import { advance, departmentsGalaxy, must, standInWorld, T0 } from '../testing/departments-kit.js';
import { MS_PER_HOUR, toGameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { bandOf, scanBoard } from './board.js';
import {
  afterCoreHit,
  chartAfterSurvey,
  knownBestPlot,
  knownStruck,
  profileFactor,
  signatureNoiseFactor,
} from './charts.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { knowledgeOf, recordSurvey } from './knowledge.js';
import { NO_SURVEY_HOOKS, surveyLevelKinds } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import { sampleTime } from './samples.js';
import { scanView } from './scan-view.js';
import { scanNoise, scanTime } from './scans.js';
import { knowledgePart } from './view.js';

const L = STAND_IN_LOCATION;
const galaxy = () => departmentsGalaxy('charts', ['a', 'b']);
const world = () =>
  standInWorld(surveyLevelKinds(L, { ...NO_SURVEY_HOOKS, surveyed: chartAfterSurvey(L) }));

function scannable(state: GalaxyState) {
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
  for (const body of system.bodies) {
    const board = scanBoard(state, system, body);
    if (board !== undefined && board.veins.length > 0) return { system, body, board };
  }
  throw new Error('no scannable body in the arrival system');
}

const charts = (state: GalaxyState, owner: string) =>
  artifactsOf(state, owner).filter((a) => a.kind === 'survey-chart');
const profiles = (state: GalaxyState, owner: string) =>
  artifactsOf(state, owner).filter((a) => a.kind === 'signature-profile');

function survey(state: GalaxyState, kind: string, bodyId: string, at: number): GalaxyState {
  const w = world();
  const started = must(w, state, { type: 'start-task', kind, params: { bodyId } }, at).state;
  return advance(w, started, at + 20 * MS_PER_HOUR).state;
}

describe('Survey Charts (0100 S6)', () => {
  it('are made on the first survey and revised as the owner learns more', () => {
    const state = galaxy();
    const { body } = scannable(state);
    const once = survey(state, 'orbital-scan', body.id, T0);
    const [chart] = charts(once, 'a');
    expect(chart?.payload).toMatchObject({ version: 1, bodyId: body.id, level: 1, struck: [] });
    const twice = survey(once, 'detailed-survey', body.id, T0 + 30 * MS_PER_HOUR);
    expect(charts(twice, 'a')).toHaveLength(1);
    expect(charts(twice, 'a')[0]).toMatchObject({
      id: chart?.id,
      payload: { version: 2, level: 2 },
    });
    // Nothing new to say: no new version.
    const again = survey(twice, 'orbital-scan', body.id, T0 + 60 * MS_PER_HOUR);
    expect((charts(again, 'a')[0]?.payload as SurveyChartPayload).version).toBe(2);
  }, 30_000);

  it('give the receiver the better knowledge, and copies keep their version', () => {
    const state = galaxy();
    const { system, body } = scannable(state);
    const surveyed = survey(state, 'detailed-survey', body.id, T0);
    const chart = charts(surveyed, 'a')[0];
    if (chart === undefined) throw new Error('no chart');
    const given = copyArtifact(surveyed, ARTIFACT_REGISTRY, chart.id, 'b', T0 + 21 * MS_PER_HOUR);
    const theirs = knowledgeOf(given.state, 'b').systems[system.system.id];
    expect(theirs?.charted).toBe(true);
    expect(theirs?.bodies[body.id]).toEqual({ level: 2, capability: 1 });

    // A receiver who knows more keeps it.
    const expert = recordSurvey(surveyed, 'b', system.system.id, body.id, 3, 4);
    const merged = copyArtifact(expert, ARTIFACT_REGISTRY, chart.id, 'b', T0 + 21 * MS_PER_HOUR);
    expect(knowledgeOf(merged.state, 'b').systems[system.system.id]?.bodies[body.id]).toEqual({
      level: 3,
      capability: 4,
    });

    // The owner learns more: their chart moves on, the copy stays as it was.
    const later = recordSurvey(given.state, 'a', system.system.id, body.id, 3, 1);
    const vein = scannable(later).board.veins[0];
    if (vein === undefined) throw new Error('no vein');
    const revised = afterCoreHit(L)(later, 'a', {
      system,
      body,
      source: vein,
      now: T0 + 40 * MS_PER_HOUR,
    });
    expect((charts(revised, 'a')[0]?.payload as SurveyChartPayload).version).toBe(2);
    expect(charts(revised, 'b')[0]?.payload).toEqual(given.artifact.payload);
  }, 30_000);

  it('carry struck deposits: the receiver knows them exactly, best plot and all', () => {
    const state = galaxy();
    const { system, body, board } = scannable(state);
    const vein = board.veins[0];
    if (vein === undefined || vein.deposit === null) throw new Error('no vein');
    // A strikes the vein's core; their chart now carries it.
    const surveyed = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    const sampled: GalaxyState = {
      ...surveyed,
      scans: {
        a: {
          [`${system.system.id}/${body.id}`]: {
            scans: [],
            samples: [{ ...vein.core, result: 'core', sourceId: vein.id, at: T0 }],
          },
        },
      },
    };
    const hit = afterCoreHit(L)(sampled, 'a', { system, body, source: vein, now: T0 });
    const chart = charts(hit, 'a')[0];
    if (chart === undefined) throw new Error('no chart');
    expect((chart.payload as SurveyChartPayload).struck.map((d) => d.id)).toEqual([vein.id]);
    const given = copyArtifact(hit, ARTIFACT_REGISTRY, chart.id, 'b', T0 + 1).state;
    expect(knownStruck(given, 'b', system, body).map((d) => d.id)).toEqual([vein.id]);
    expect(knownBestPlot(given, 'b', system, body, vein.id)).toEqual(vein.core);
    const known = knowledgePart(given, 'b', L)
      .systems.find((s) => s.id === system.system.id)
      ?.bodies.find((b) => b.id === body.id);
    expect(known?.detailed?.deposits.find((d) => d.id === vein.id)?.estimate.text).toMatch(
      /^exactly /,
    );
  }, 30_000);
});

describe('Signature Profiles (0100 S5)', () => {
  it('are earned on the first hit, improve with later ones, and cap', () => {
    const state = galaxy();
    const { system, body, board } = scannable(state);
    const vein = board.veins[0];
    if (vein === undefined || vein.material === null) throw new Error('no vein');
    const band = bandOf(vein.material);
    const hitOnce = afterCoreHit(L);
    expect(signatureNoiseFactor(state, 'a', band, body)).toBe(1);

    let next = hitOnce(state, 'a', { system, body, source: vein, now: T0 });
    expect(profiles(next, 'a').map((p) => p.payload)).toEqual([
      { material: vein.material, worldType: body.type, hits: 1 },
    ]);
    const first = signatureNoiseFactor(next, 'a', band, body);
    expect(first).toBe(profileFactor(1));
    expect(first).toBeLessThan(1);
    expect(scanNoise(next, 'a', band, body, signatureNoiseFactor)).toBeLessThan(
      scanNoise(state, 'a', band, body, signatureNoiseFactor),
    );

    const { maxHits } = tuning.surveying.signatureProfile.value;
    for (let i = 0; i < maxHits + 3; i += 1) {
      next = hitOnce(next, 'a', { system, body, source: vein, now: T0 + i });
    }
    expect(profiles(next, 'a')).toHaveLength(1);
    expect((profiles(next, 'a')[0]?.payload as SignatureProfilePayload).hits).toBe(maxHits);
    const capped = signatureNoiseFactor(next, 'a', band, body);
    expect(capped).toBeLessThan(first);
    expect(capped).toBe(profileFactor(maxHits));
    expect(profileFactor(maxHits + 5)).toBe(capped);

    // Only that material's band, on that world type, and only for the Commander who holds it.
    const other = (['metals', 'volatiles', 'exotic', 'biological'] as const).find(
      (b) => b !== band,
    );
    if (other !== undefined) expect(signatureNoiseFactor(next, 'a', other, body)).toBe(1);
    expect(signatureNoiseFactor(next, 'a', band, { ...body, type: 'not-a-type' as never })).toBe(1);
    expect(signatureNoiseFactor(next, 'b', band, body)).toBe(1);
    // A copy helps its holder too.
    const profile = profiles(next, 'a')[0];
    if (profile === undefined) throw new Error('no profile');
    const shared = copyArtifact(next, ARTIFACT_REGISTRY, profile.id, 'b', T0 + 100).state;
    expect(signatureNoiseFactor(shared, 'b', band, body)).toBe(capped);
  }, 30_000);
});

describe('the scan view’s noise (AR-0144)', () => {
  it('shows each band’s noise and where a profile reduces it', () => {
    const state = galaxy();
    const { system, body, board } = scannable(state);
    const vein = board.veins[0];
    if (vein === undefined || vein.material === null) throw new Error('no vein');
    const band = bandOf(vein.material);
    const surveyed = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    const before = scanView(surveyed, 'a', system, body, 2, L);
    expect(before?.bands.map((b) => b.band)).toEqual([
      'metals',
      'volatiles',
      'biological',
      'exotic',
    ]);
    expect(before?.bands.every((b) => b.profileFactor === 1)).toBe(true);
    expect(before?.scanDuration).toBe(toGameDuration(scanTime(body.radius)));
    expect(before?.sampleDuration).toBe(toGameDuration(sampleTime(body.radius)));

    const profiled = afterCoreHit(L)(surveyed, 'a', { system, body, source: vein, now: T0 });
    const after = scanView(profiled, 'a', system, body, 2, L);
    const was = before?.bands.find((b) => b.band === band);
    const now = after?.bands.find((b) => b.band === band);
    expect(now?.profileFactor).toBe(profileFactor(1));
    expect(now?.noise).toBeLessThan(was?.noise ?? 0);
  }, 30_000);
});
