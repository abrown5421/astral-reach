// Dev Nutrillium grants (AR-0147).

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { availableNutrillium, nutrilliumOf } from '../nutrillium/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { DEV_ACTIONS, DEV_NUTRILLIUM_GRANTED_EVENT } from './index.js';

const grant = (payload: Record<string, unknown>) =>
  applyAction(
    DEV_ACTIONS,
    departmentsGalaxy('dev-nutrillium'),
    { type: 'grant-dev-nutrillium', commanderId: 'a', ...payload },
    { now: T0 + 1 },
  );

describe('grant-dev-nutrillium (AR-0147)', () => {
  it('adds a behavior to the stock and reports it', () => {
    const done = grant({ behavior: 'nt-6', amount: 2 });
    if (!done.ok) throw new Error(done.rejection.message);
    expect(availableNutrillium(done.state, 'a', 'nt-6', T0 + 1)).toBeCloseTo(2, 3);
    expect(nutrilliumOf(done.state, 'a').ventOrder).toBe('vent-overflow');
    expect(done.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: DEV_NUTRILLIUM_GRANTED_EVENT,
          data: { behavior: 'nt-6', amount: 2 },
        }),
      ]),
    );
  }, 30_000);

  it('keeps a grant beyond containment, uncontained (not a byproduct, so never vented)', () => {
    const done = grant({ behavior: 'nt-1', amount: 9 });
    if (!done.ok) throw new Error(done.rejection.message);
    expect(availableNutrillium(done.state, 'a', 'nt-1', T0 + 1)).toBeCloseTo(9, 3);
  }, 30_000);

  it('refuses an unknown Commander and bad amounts', () => {
    const missing = grant({ commanderId: 'zz', behavior: 'nt-4', amount: 1 });
    expect(missing.ok ? null : missing.rejection.code).toBe('NOT_FOUND');
    const negative = grant({ behavior: 'nt-4', amount: -1 });
    expect(negative.ok ? null : negative.rejection.code).toBe('VALIDATION');
  }, 30_000);
});
