// Regrowth (AR-0156; 0073 75a–75d, 75h).
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { arrivalFloors, type Deposit } from '../space/index.js';
import { galaxyOf, surveyedSystem } from '../survey/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR, toRealMs, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { vesselOf } from '../travel/index.js';
import { faceAt, fullFace, takeFromFace, type DepositSite } from './faces.js';
import { fullRegrowthTime, recoveryTime, regrowthFloor } from './regrowth.js';

function siteIn(state: GalaxyState, systemId: string, pick: (d: Deposit) => boolean): DepositSite {
  const system = surveyedSystem(galaxyOf(state), systemId);
  if (system === undefined) throw new Error('no system');
  for (const body of system.bodies) {
    const deposit = system.bodyDetail(body.id)?.deposits.find(pick);
    if (deposit !== undefined) return { systemId, bodyId: body.id, deposit };
  }
  throw new Error('no such deposit');
}

const real = (gameMs: number) => toRealMs(gameMs as GameDuration);
const realDays = (gameMs: number) => real(gameMs) / MS_PER_DAY;

describe('regrowth rates (0073 75d)', () => {
  it('takes about 1–2, 3–5, 7–14 and 21–42 real days by rarity, Relic Alloy never', () => {
    expect(realDays(fullRegrowthTime('plant-biomass'))).toBeGreaterThanOrEqual(1);
    expect(realDays(fullRegrowthTime('plant-biomass'))).toBeLessThanOrEqual(2);
    const t = tuning.regrowth.fullTime.value;
    expect([t.common, t.uncommon, t.rare, t['very-rare']].map(realDays)).toEqual([
      1.5, 4, 10.5, 31.5,
    ]);
    expect(fullRegrowthTime('relic-alloy')).toBe(Infinity);
  });

  it('regrows volatiles faster and minerals slower; Zephyrium fast, Hadalite slow', () => {
    // Water Ice and Iron Ore are both Common.
    expect(fullRegrowthTime('water-ice')).toBeLessThan(fullRegrowthTime('iron-ore'));
    expect(fullRegrowthTime('zephyrium')).toBeLessThan(fullRegrowthTime('lumenite'));
    expect(fullRegrowthTime('hadalite')).toBeGreaterThan(fullRegrowthTime('platinum-group-ore'));
  });
});

describe('the regrowth curve (0073 75c)', () => {
  const state = departmentsGalaxy('regrowth-curve', ['a']);
  const site = siteIn(state, vesselOf(state, 'a').systemId, (d) => d.material === 'iron-ore');
  const full = fullFace(site);

  it('recovers fastest from part full and slowest from bare: strip mining costs later', () => {
    const half = recoveryTime(site, full, full / 2) ?? 0;
    const bare = recoveryTime(site, full, 0) ?? 0;
    expect(bare).toBeCloseTo(fullRegrowthTime('iron-ore'), -3);
    expect(half).toBeLessThan(0.6 * bare);
    // A bare face gains little in its first tenth of the time; a half face gains much more.
    const tenth = bare / 10;
    const fromBare = takeFromFace(state, site, full, T0);
    const fromHalf = takeFromFace(state, site, full / 2, T0);
    const gainBare = faceAt(fromBare, site, T0 + real(tenth));
    const gainHalf = faceAt(fromHalf, site, T0 + real(tenth)) - full / 2;
    expect(gainHalf).toBeGreaterThan(5 * gainBare);
    // Back to full in the end.
    expect(faceAt(fromBare, site, T0 + real(bare))).toBeGreaterThanOrEqual(0.99 * full - 1e-6);
  });

  it('comes out the same however time is cut: only the last extraction is stored', () => {
    const mined = takeFromFace(state, site, full * 0.8, T0);
    const at = T0 + 3 * MS_PER_DAY;
    const direct = faceAt(mined, site, at);
    // Taking nothing at an hour in between stores the face then; the curve carries on unchanged.
    let stepped = mined;
    for (let h = 7; h < 72; h += 7) stepped = takeFromFace(stepped, site, 0, T0 + h * MS_PER_HOUR);
    expect(faceAt(stepped, site, at)).toBeCloseTo(direct, 1);
    expect(Object.keys(mined.faces)).toHaveLength(1);
  });
});

describe('regrowth floors (0073 75h, rule 11)', () => {
  it('brings a stripped guaranteed deposit in an arrival system back to its floor within a day', () => {
    const state = departmentsGalaxy('regrowth-floor', ['a']);
    const galaxy = galaxyOf(state);
    const arrival = galaxy.starts()[0]?.arrivalSystemId;
    if (arrival === undefined) throw new Error('no arrival system');
    for (const material of ['bauxite', 'copper-ore', 'water-ice']) {
      const site = siteIn(
        state,
        arrival,
        (d) => d.material === material && d.place.kind !== 'layer',
      );
      const full = fullFace(site);
      const floor = regrowthFloor(state, site, full);
      expect(floor, material).toBe(Math.min(full, arrivalFloors().get(material) ?? 0));
      // Another Commander strips it bare.
      const stripped = takeFromFace(state, site, full, T0);
      expect(faceAt(stripped, site, T0)).toBe(0);
      const day = T0 + toRealMs(tuning.regrowth.floorTime.value);
      expect(faceAt(stripped, site, day), material).toBeGreaterThanOrEqual(floor - 1e-6);
      expect(faceAt(stripped, site, T0 + MS_PER_HOUR), material).toBeGreaterThan(0);
    }
  }, 60_000);

  it('gives other deposits no floor', () => {
    const state = departmentsGalaxy('regrowth-floor', ['a']);
    const site = siteIn(state, vesselOf(state, 'a').systemId, (d) => d.material === 'iron-ore');
    expect(regrowthFloor(state, site, fullFace(site))).toBe(0);
  }, 60_000);
});
