// Each Commander's knowledge (AR-0132; 0100 S1, 0054 8a, 8e): arrival shows the star and the large
// planets, views carry no unknown generated facts, and merging keeps the better record.
import { describe, expect, it } from 'vitest';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import {
  knowledgeOf,
  mergeKnowledge,
  recordFound,
  recordSurvey,
  recordSystemVisit,
  systemView,
} from './knowledge.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import type { CommanderKnowledge } from './schema.js';
import { knowledgePart } from './view.js';

const galaxy = () => departmentsGalaxy('knowledge', ['a', 'b']);

function arrival(state = galaxy()): SurveyedSystem {
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a'));
  if (system === undefined) throw new Error('no arrival system');
  return system;
}

/** Every body ID in the view's systems. */
const viewedBodyIds = (part: ReturnType<typeof knowledgePart>) =>
  part.systems.flatMap((s) => s.bodies.map((b) => b.id));

describe('arrival (0054 8a)', () => {
  it('shows the star and the large planets only', () => {
    const state = galaxy();
    const system = arrival(state);
    const large = system.bodies.filter((b) => b.knownOnArrival).map((b) => b.id);
    const hidden = system.bodies.filter((b) => !b.knownOnArrival);
    expect(large.length).toBeGreaterThan(0);
    expect(hidden.length).toBeGreaterThan(0);
    const part = knowledgePart(state, 'a', STAND_IN_LOCATION);
    expect(part.currentSystemId).toBe(system.system.id);
    expect(part.systems).toHaveLength(1);
    const [known] = part.systems;
    expect(known?.visited).toBe(true);
    expect(known?.stars.length).toBeGreaterThan(0);
    expect(known?.bodies.map((b) => b.id)).toEqual(large);
    expect(known?.bodies.every((b) => b.level === 0 && b.kind === 'planet')).toBe(true);
    // Nothing is stored for it: arrival is worked out when read.
    expect(knowledgeOf(state, 'a')).toEqual({ systems: {} });
  });

  it('shows a charted system’s large planets without a visit, and nothing of an unknown one', () => {
    const state = galaxy();
    const here = arrival(state);
    // Another system, charted but never visited.
    const other = galaxyOf(state)
      .field.systemsWithin(here.system.position, 40)
      .find((s) => s.id !== here.system.id);
    if (other === undefined) throw new Error('no neighbor');
    const otherSystem = surveyedSystem(galaxyOf(state), other.id) as SurveyedSystem;
    expect(systemView(state, 'a', otherSystem, STAND_IN_LOCATION).bodies.size).toBe(0);
    const charted = {
      ...state,
      knowledge: {
        a: { systems: { [other.id]: { visited: false, charted: true, sweeps: 0, bodies: {} } } },
      },
    };
    const view = systemView(charted, 'a', otherSystem, STAND_IN_LOCATION);
    expect([...view.bodies.keys()]).toEqual(
      otherSystem.bodies.filter((b) => b.knownOnArrival).map((b) => b.id),
    );
    expect(view.visited).toBe(false);
    // A visit recorded by travel (E14) counts the same way.
    const visited = recordSystemVisit(state, 'a', other.id);
    expect(systemView(visited, 'a', otherSystem, STAND_IN_LOCATION).visited).toBe(true);
  });
});

describe('the knowledge view (0100 S1)', () => {
  it('carries no generated fact of a body the Commander hasn’t found', () => {
    const state = galaxy();
    const system = arrival(state);
    const moon = system.bodies.find((b) => b.parentId !== null);
    if (moon === undefined) throw new Error('the arrival system has no moon');
    const part = knowledgePart(state, 'a', STAND_IN_LOCATION);
    const json = JSON.stringify(part);
    const shown = new Set(viewedBodyIds(part));
    for (const body of system.bodies) {
      if (shown.has(body.id)) continue;
      expect(json, body.id).not.toContain(`"${body.id}"`);
      expect(json, body.id).not.toContain(`"${system.designations.bodies.get(body.id) as string}"`);
    }
    expect(shown.has(moon.id)).toBe(false);
    // Once found, it appears, at level 0.
    const found = recordFound(state, 'a', system.system.id, [moon.id]);
    const after = knowledgePart(found, 'a', STAND_IN_LOCATION).systems[0];
    expect(after?.bodies.find((b) => b.id === moon.id)).toMatchObject({
      kind: 'moon',
      parentId: moon.parentId,
      level: 0,
    });
  });

  it('is private: what one Commander finds, another doesn’t see', () => {
    const state = galaxy();
    const system = arrival(state);
    const moon = system.bodies.find((b) => b.parentId !== null) as { id: string };
    const found = recordFound(state, 'a', system.system.id, [moon.id]);
    expect(viewedBodyIds(knowledgePart(found, 'a', STAND_IN_LOCATION))).toContain(moon.id);
    expect(viewedBodyIds(knowledgePart(found, 'b', STAND_IN_LOCATION))).not.toContain(moon.id);
  });
});

describe('recording surveys', () => {
  it('keeps the highest level, and raises capability on a better re-survey at that level', () => {
    const state = galaxy();
    const id = arrival(state).system.id;
    let next = recordSurvey(state, 'a', id, 'b1', 2, 1);
    next = recordSurvey(next, 'a', id, 'b1', 1, 3);
    expect(knowledgeOf(next, 'a').systems[id]?.bodies['b1']).toEqual({ level: 2, capability: 1 });
    next = recordSurvey(next, 'a', id, 'b1', 2, 2);
    expect(knowledgeOf(next, 'a').systems[id]?.bodies['b1']).toEqual({ level: 2, capability: 2 });
    next = recordFound(next, 'a', id, ['b1']);
    expect(knowledgeOf(next, 'a').systems[id]?.bodies['b1']).toEqual({ level: 2, capability: 2 });
  });
});

describe('mergeKnowledge (AR-0140)', () => {
  const a: CommanderKnowledge = {
    systems: {
      x: {
        visited: true,
        charted: false,
        sweeps: 1,
        bodies: { b1: { level: 2, capability: 1 }, b2: { level: 1, capability: 3 } },
      },
    },
  };
  const b: CommanderKnowledge = {
    systems: {
      x: {
        visited: false,
        charted: true,
        sweeps: 3,
        bodies: {
          b1: { level: 1, capability: 4 },
          b2: { level: 1, capability: 4 },
          b3: { level: 0, capability: 1 },
        },
      },
      y: { visited: false, charted: true, sweeps: 0, bodies: {} },
    },
  };

  it('keeps the better level per body, then the better capability', () => {
    const merged = mergeKnowledge(a, b);
    expect(merged.systems['x']).toEqual({
      visited: true,
      charted: true,
      sweeps: 3,
      bodies: {
        b1: { level: 2, capability: 1 },
        b2: { level: 1, capability: 4 },
        b3: { level: 0, capability: 1 },
      },
    });
    expect(merged.systems['y']).toEqual(b.systems['y']);
  });

  it('is the same whichever way round', () => {
    expect(mergeKnowledge(a, b)).toEqual(mergeKnowledge(b, a));
    expect(mergeKnowledge(a, a)).toEqual(a);
  });
});

it('starts every galaxy with no stored knowledge', () => {
  expect(galaxy().knowledge).toEqual({});
  expect(T0).toBeGreaterThan(0);
});
