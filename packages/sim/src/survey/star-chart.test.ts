// The local star chart (AR-0142; 0100 S8): from milestone 2 it lists the stars within jump range
// with their type and distance, and lists no planets for systems not visited or charted.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { distance } from '../space/shape.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { galaxyOf, systemById } from './generation.js';
import { updateSystem } from './knowledge.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import { localStarChart, StarChartPartSchema, type JumpRangeProvider } from './star-chart.js';
import { knowledgePart } from './view.js';

/** The state with Commander `a` awarded milestones 1 to `reached`. */
function atMilestone(state: GalaxyState, reached: number): GalaxyState {
  const awarded = Array.from({ length: reached }, (_, i) => ({
    number: (i + 1) as 1,
    at: T0,
  }));
  return { ...state, milestones: { ...state.milestones, a: { awarded, closed: reached } } };
}

const galaxy = () => departmentsGalaxy('star-chart', ['a']);
const range = (ly: number): JumpRangeProvider => ({ range: () => ly });

describe('the local star chart (0100 S8)', () => {
  it('appears at milestone 2, not before', () => {
    const state = galaxy();
    expect(localStarChart(state, 'a', STAND_IN_LOCATION)).toBeNull();
    expect(localStarChart(atMilestone(state, 1), 'a', STAND_IN_LOCATION)).toBeNull();
    const chart = localStarChart(atMilestone(state, 2), 'a', STAND_IN_LOCATION);
    expect(StarChartPartSchema.parse(chart)).toEqual(chart);
    expect(chart).toMatchObject({ fromSystemId: arrivalSystemOf(state, 'a'), range: 15 });
    // Like a real arrival, a placed Commander's stand-in has a star within the stage-one range.
    expect(chart?.stars.length).toBeGreaterThan(0);
  });

  it('lists only stars in range, nearest first, with type and distance', () => {
    const state = atMilestone(galaxy(), 2);
    const chart = localStarChart(state, 'a', STAND_IN_LOCATION, range(40));
    if (chart === null) throw new Error('no chart');
    const g = galaxyOf(state);
    const from = systemById(g, chart.fromSystemId);
    if (from === undefined) throw new Error('no system');
    const expected = g.field
      .systemsWithin(from.position, 40)
      .filter((s) => s.id !== from.id && distance(s.position, from.position) <= 40)
      .map((s) => s.id)
      .sort();
    expect(chart.stars.map((s) => s.systemId).sort()).toEqual(expected);
    expect(chart.stars.every((s) => s.distance <= 40 && s.distance > 0)).toBe(true);
    const distances = chart.stars.map((s) => s.distance);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    for (const star of chart.stars) {
      expect(star.code).toMatch(/^[A-Z]+-\d+$/);
      expect(star.starClass.length).toBeGreaterThan(0);
    }
    const nearer = localStarChart(state, 'a', STAND_IN_LOCATION, range(10));
    expect(nearer?.stars.every((s) => s.distance <= 10)).toBe(true);
    expect(nearer?.stars.length).toBeLessThanOrEqual(chart.stars.length);
  });

  it('shows no planets for stars not visited or charted; a chart shows them', () => {
    const state = atMilestone(galaxy(), 2);
    const wide = range(40);
    const chart = localStarChart(state, 'a', STAND_IN_LOCATION, wide);
    const neighbor = chart?.stars[0];
    if (neighbor === undefined) throw new Error('no neighbor');
    expect(neighbor).toMatchObject({ visited: false, charted: false });
    expect(Object.keys(neighbor)).not.toContain('bodies');
    const known = knowledgePart(state, 'a', STAND_IN_LOCATION).systems.map((s) => s.id);
    expect(known).not.toContain(neighbor.systemId);

    const charted = updateSystem(state, 'a', neighbor.systemId, (s) => ({ ...s, charted: true }));
    expect(localStarChart(charted, 'a', STAND_IN_LOCATION, wide)?.stars[0]).toMatchObject({
      systemId: neighbor.systemId,
      charted: true,
    });
    const system = knowledgePart(charted, 'a', STAND_IN_LOCATION).systems.find(
      (s) => s.id === neighbor.systemId,
    );
    expect(system?.bodies.length).toBeGreaterThan(0);
    expect(system?.bodies.every((b) => b.kind === 'planet' && b.level === 0)).toBe(true);
  });
});
