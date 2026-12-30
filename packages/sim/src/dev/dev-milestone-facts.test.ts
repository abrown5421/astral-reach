// Dev milestone facts (AR-0117): set some, keep the rest; read by the dev measure providers only.

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { civilizationMeasures, MEASURE_PROVIDERS } from '../milestones/index.js';
import { gameRules } from '../rules/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { DEV_ACTIONS, devMilestoneFacts } from './index.js';

const set = (payload: Record<string, unknown>) =>
  applyAction(
    DEV_ACTIONS,
    departmentsGalaxy('dev-facts'),
    { type: 'set-dev-milestone-facts', ...payload },
    { now: T0 },
  );

describe('set-dev-milestone-facts (AR-0117)', () => {
  it('sets the facts named and keeps the rest', () => {
    const first = set({ commanderId: 'a', flags: { homeWorldFounded: true }, population: 400 });
    if (!first.ok) throw new Error(first.rejection.message);
    const second = applyAction(
      DEV_ACTIONS,
      first.state,
      {
        type: 'set-dev-milestone-facts',
        commanderId: 'a',
        flags: { firstHarvest: true },
        holdings: 2,
      },
      { now: T0 },
    );
    if (!second.ok) throw new Error(second.rejection.message);
    expect(devMilestoneFacts(second.state, 'a')).toEqual({
      flags: { homeWorldFounded: true, firstHarvest: true },
      population: 400,
      holdings: 2,
    });
    expect(devMilestoneFacts(second.state, 'b')).toEqual({ flags: {}, population: 0, holdings: 0 });
  });

  it('feeds the dev measure providers, never the game’s own', () => {
    const result = set({
      commanderId: 'a',
      flags: { arrivalSystemMapped: true },
      population: 400,
      holdings: 3,
    });
    if (!result.ok) throw new Error(result.rejection.message);
    const dev = civilizationMeasures(result.state, 'a', gameRules({ dev: true }).measures);
    const real = civilizationMeasures(result.state, 'a', MEASURE_PROVIDERS);
    expect(dev.flags.arrivalSystemMapped).toBe(true);
    expect(dev.population - real.population).toBe(400);
    expect(dev.holdings).toBe(3);
    expect(real.flags.arrivalSystemMapped).toBe(false);
    expect(real.holdings).toBe(0);
    expect(gameRules({ dev: false }).measures).toBe(MEASURE_PROVIDERS);
  });

  it('refuses an empty change, an unknown Commander or a bad flag', () => {
    expect(set({ commanderId: 'a' })).toMatchObject({
      ok: false,
      rejection: { code: 'VALIDATION' },
    });
    expect(set({ commanderId: 'zed', population: 1 })).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_FOUND' },
    });
    expect(set({ commanderId: 'a', flags: { started: false } }).ok).toBe(false);
    expect(set({ commanderId: 'a', population: -1 }).ok).toBe(false);
  });
});
