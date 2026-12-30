// The favor view's panel facts (AR-0130; 0079 63h): each holder's rest point and trend, and the
// trouble an internal faction causes now, matching the rules that apply them.
import { describe, expect, it } from 'vitest';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { MS_PER_DAY } from '../time/index.js';
import { applyFavorChanges } from './change.js';
import { troubleModifier } from './trouble.js';
import { favorPart, favorTrend } from './view.js';

const galaxy = () => departmentsGalaxy('favor-view', ['a']);
/** The Crew's favor changed `times` times by `delta` (each change moves at most a tier). */
function change(delta: number, times = 1) {
  let state = galaxy();
  for (let i = 0; i < times; i += 1) {
    state = applyFavorChanges(state, 'a', [{ holderId: 'crew', delta }], {
      source: 'deliberate',
      reason: 'test',
      now: T0,
    }).state;
  }
  return state;
}

describe('the favor view’s trend and trouble (AR-0130)', () => {
  it('names the direction fading takes favor', () => {
    expect(favorTrend(30, 50)).toBe('rising');
    expect(favorTrend(70, 50)).toBe('falling');
    expect(favorTrend(50.2, 50)).toBe('steady');
    expect(favorTrend(10, null)).toBe('steady');
  });

  it('shows a faction below its rest point rising toward it, and the trouble it causes', () => {
    const state = change(-100, 2);
    const crew = favorPart(state, 'a', T0 + MS_PER_DAY).holders.find((h) => h.holderId === 'crew');
    expect(crew?.restPoint).toBeGreaterThan(crew?.value as number);
    expect(crew?.trend).toBe('rising');
    const modifier = troubleModifier(state, 'a', 'task-speed', T0 + MS_PER_DAY);
    expect(crew?.trouble).toEqual({
      area: 'task-speed',
      strength: modifier.strength,
      severe: 'mutiny',
    });
    expect(crew?.trouble?.strength).toBeGreaterThan(0);
  });

  it('shows no trouble for a content faction, and none for holders that aren’t factions', () => {
    const holders = favorPart(change(10), 'a', T0).holders;
    expect(holders.find((h) => h.holderId === 'crew')?.trouble).toBeNull();
    expect(holders.find((h) => h.holderId === 'crew')?.trend).toBe('falling');
    for (const h of holders.filter((x) => x.kind !== 'internal-faction')) {
      expect(h.trouble).toBeNull();
    }
  });
});
