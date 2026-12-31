// E15's regression, solvability and catch-up tests (AR-0162; 0060, 0061, 0073, CLAUDE.md testing
// rules): the refining landscape for a known seed, the Standard Protocol's way out from any ore,
// regrowth floors and catch-up across long gaps.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { GENERATOR_V1 } from '../generators/registry.js';
import { cargoAmount, gradedOre, loadCargo } from '../materials/index.js';
import { faceAt, fullFace, takeFromFace, type DepositSite } from '../materials/faces.js';
import { regrowthFloor } from '../materials/regrowth.js';
import { nutrilliumOf, stockAt } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import { arrivalFloors, ORE_GRADES, type Deposit } from '../space/index.js';
import { galaxyOf, surveyedSystem } from '../survey/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { refiningFingerprint } from './landscape.js';
import { batchLimit, standardProtocolId, standardYield } from './processes.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

const WEEK = 7 * MS_PER_DAY;

describe('the refining landscape for a known seed (seed regression)', () => {
  it('is the same as when it was first generated', () => {
    const landscape = GENERATOR_V1.refining.landscape(GENERATOR_V1.seeds.root('astral-reach'));
    expect(refiningFingerprint(landscape)).toEqual({
      peaks: 14,
      nt9: 2,
      first: {
        behavior: 'nt-7',
        variant: 'dirty',
        at: { temperature: 6, fieldStrength: 6, gravityGradient: 2 },
        width: 1.6,
        byproduct: 'nt-2',
      },
      hash: 'd95fda8f0bee8f246277be050a08c50e',
    });
  });
});

describe(
  'the A.R.I. Standard Protocol always yields NT-9 (0060 R3, 0061)',
  { timeout: 30_000 },
  () => {
    it.each(ORE_GRADES)('from %s ore', (grade) => {
      const state = loadCargo(
        departmentsGalaxy(`standard-${grade}`),
        'a',
        gradedOre(grade),
        12,
      ).state;
      const started = must(
        world,
        state,
        {
          type: 'start-task',
          kind: 'run-process',
          params: { process: standardProtocolId('nt-9'), ore: 12, grade },
        },
        T0,
      );
      const end = started.state.tasks['a']?.running[0]?.endsAt ?? 0;
      const done = advance(world, started.state, end);
      const before = stockAt(nutrilliumOf(state, 'a'), T0)['nt-9'] ?? 0;
      const after = stockAt(nutrilliumOf(done.state, 'a'), end)['nt-9'] ?? 0;
      expect(after - before).toBeGreaterThan(0);
      expect(after - before).toBeCloseTo(standardYield('nt-9', 12, grade), 3);
    });

    it('turns a system’s residual floor into at least one short jump of NT-9 (0022, 0062)', () => {
      const floor = tuning.residualOre.floor.value;
      expect(standardYield('nt-9', floor, 'residual')).toBeGreaterThanOrEqual(
        tuning.residualOre.crude.value.jumpNt9,
      );
      // Batches are smaller than the floor, so it takes a few runs; each fits.
      expect(Math.ceil(floor / batchLimit(1))).toBeLessThanOrEqual(5);
    });

    it('works through a week offline on a standing order, the same in one catch-up as day by day', () => {
      const state = loadCargo(
        departmentsGalaxy('standing-week'),
        'a',
        gradedOre('standard'),
        200,
      ).state;
      const started = must(
        world,
        state,
        {
          type: 'start-task',
          kind: 'run-process',
          params: { process: standardProtocolId('nt-7'), ore: 40, grade: 'standard', repeat: true },
        },
        T0,
      ).state;
      const once = advance(world, started, T0 + WEEK).state;
      let stepped: GalaxyState = started;
      for (let day = 1; day <= 7; day += 1)
        stepped = advance(world, stepped, T0 + day * MS_PER_DAY).state;
      expect(cargoAmount(once, 'a', gradedOre('standard'))).toBe(0);
      expect(stepped.nutrillium).toEqual(once.nutrillium);
      expect(stepped.stockpiles).toEqual(once.stockpiles);
      const made = stockAt(nutrilliumOf(once, 'a'), T0 + WEEK)['nt-7'] ?? 0;
      const before = stockAt(nutrilliumOf(state, 'a'), T0)['nt-7'] ?? 0;
      expect(made - before).toBeCloseTo(5 * standardYield('nt-7', 40, 'standard'), 3);
    }, 60_000);
  },
);

describe('regrowth floors and catch-up (0073 75c, 75h)', { timeout: 30_000 }, () => {
  function arrivalSite(seed: string, pick: (d: Deposit) => boolean) {
    const state = departmentsGalaxy(seed);
    const systemId = galaxyOf(state).starts()[0]?.arrivalSystemId;
    if (systemId === undefined) throw new Error('no arrival system');
    const system = surveyedSystem(galaxyOf(state), systemId);
    if (system === undefined) throw new Error('no system');
    for (const body of system.bodies) {
      const deposit = system.bodyDetail(body.id)?.deposits.find(pick);
      if (deposit !== undefined) return { state, site: { systemId, bodyId: body.id, deposit } };
    }
    throw new Error('no such deposit');
  }

  it('brings a stripped guaranteed deposit back to its floor and keeps climbing over weeks', () => {
    const { state, site } = arrivalSite(
      'floors-weeks',
      (d) => d.material === 'water-ice' && d.place.kind !== 'layer',
    );
    const full = fullFace(site);
    const stripped = takeFromFace(state, site, full, T0);
    const floor = regrowthFloor(stripped, site as DepositSite, full);
    expect(floor).toBeGreaterThan(0);
    expect(floor).toBeLessThanOrEqual(Math.min(full, arrivalFloors().get('water-ice') ?? full));
    const at = [MS_PER_HOUR, MS_PER_DAY, WEEK, 4 * WEEK].map((gap) =>
      faceAt(stripped, site, T0 + gap),
    );
    for (let i = 1; i < at.length; i += 1) expect(at[i]).toBeGreaterThanOrEqual(at[i - 1] ?? 0);
    expect(at[1]).toBeGreaterThanOrEqual(floor * 0.999);
    expect(at[3]).toBeLessThanOrEqual(full);
    expect(at[3]).toBeGreaterThanOrEqual(0.99 * full);
  });

  it('reads the same after a long gap whether the galaxy was advanced in one step or many', () => {
    const { state, site } = arrivalSite('floors-catch-up', (d) => d.material === 'iron-ore');
    const stripped = takeFromFace(state, site, fullFace(site) / 2, T0);
    const once = advance(world, stripped, T0 + 3 * WEEK).state;
    let stepped = stripped;
    for (let day = 1; day <= 21; day += 1)
      stepped = advance(world, stepped, T0 + day * MS_PER_DAY).state;
    expect(faceAt(stepped, site, T0 + 3 * WEEK)).toBeCloseTo(faceAt(once, site, T0 + 3 * WEEK), 6);
  }, 60_000);
});
