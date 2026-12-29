// Activity and visits (AR-0096): times move forward for active Commanders only.

import { describe, expect, it } from 'vitest';
import { createGalaxyState, placedCommander, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { recordActivity, recordVisit } from './index.js';

const T0 = 1_767_225_600_000;
const HOUR = 3_600_000;

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('activity'), 1, T0);
  const ownerless = { ...placedCommander('commander-2', T0), status: 'ownerless' as const };
  return {
    ...state,
    commanders: { 'commander-1': placedCommander('commander-1', T0), 'commander-2': ownerless },
  };
}

describe.each([
  ['recordActivity', recordActivity, 'lastActivityAt'],
  ['recordVisit', recordVisit, 'lastVisitAt'],
] as const)('%s', (_name, record, field) => {
  const other = field === 'lastActivityAt' ? 'lastVisitAt' : 'lastActivityAt';

  it(`moves ${field} forward and leaves everything else`, () => {
    const state = galaxy();
    const next = record(state, 'commander-1', T0 + HOUR);
    expect(next.commanders['commander-1']?.[field]).toBe(T0 + HOUR);
    expect(next.commanders['commander-1']?.[other]).toBe(T0);
    expect(next.commanders['commander-2']).toBe(state.commanders['commander-2']);
    expect(state.commanders['commander-1']?.[field]).toBe(T0);
  });

  it('never moves it back, and returns the same state when nothing changes', () => {
    const later = record(galaxy(), 'commander-1', T0 + 2 * HOUR);
    expect(record(later, 'commander-1', T0 + HOUR)).toBe(later);
    expect(record(later, 'commander-1', T0 + 2 * HOUR)).toBe(later);
  });

  it('leaves ownerless and unknown Commanders alone', () => {
    const state = galaxy();
    expect(record(state, 'commander-2', T0 + HOUR)).toBe(state);
    expect(record(state, 'commander-9', T0 + HOUR)).toBe(state);
  });
});
