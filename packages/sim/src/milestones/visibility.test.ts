// Milestone visibility (AR-0114): only detected Commanders' milestones appear in a view, tested
// against the projection; "much weaker" matches the tuned gap.

import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import { BASE_VIEW_PARTS, defineViewParts, eventsFor, viewFor } from '../views/index.js';
import {
  isMuchWeaker,
  knownMilestones,
  knownMilestonesPart,
  MILESTONE_AWARDED_EVENT,
  NO_DETECTION,
  type DetectionProvider,
  type MilestonesPart,
} from './index.js';

const base = departmentsGalaxy('visibility', ['a', 'b', 'c']);

/** The galaxy with each Commander awarded milestones 1 to their number. */
function withMilestones(numbers: Record<string, number>): GalaxyState {
  const milestones = Object.fromEntries(
    Object.entries(numbers).map(([id, n]) => [
      id,
      { awarded: Array.from({ length: n }, (_, i) => ({ number: i + 1, at: T0 })), closed: 0 },
    ]),
  );
  return { ...base, milestones };
}

const state = withMilestones({ a: 3, b: 6, c: 1 });

/** A stand-in detection: who each viewer has detected. */
const detects =
  (table: Record<string, readonly string[]>): DetectionProvider =>
  (_state, viewerId) =>
    table[viewerId] ?? [];

function partFor(viewerId: string, detection: DetectionProvider) {
  const views = defineViewParts({
    ...BASE_VIEW_PARTS,
    knownMilestones: knownMilestonesPart(detection),
  });
  const view = viewFor(state, viewerId, T0, views);
  if (!view.ok) throw new Error(view.error.message);
  return view.view.parts.knownMilestones;
}

describe('milestone visibility (AR-0114)', () => {
  it('shows no other Commander before detection exists (E24)', () => {
    for (const id of ['a', 'b', 'c']) expect(partFor(id, NO_DETECTION)).toEqual({ commanders: [] });
    const rules = gameRules({ dev: false });
    const view = viewFor(state, 'a', T0, rules.views);
    if (!view.ok) throw new Error(view.error.message);
    expect(view.view.parts.knownMilestones).toEqual({ commanders: [] });
    // Nothing else in the view names another Commander's milestone either. The viewer's own
    // milestones part names all 21 on its ladder (AR-0116), so it's checked on its own: it's a's.
    const { milestones: own, ...rest } = view.view.parts;
    expect((own as MilestonesPart).current.number).toBe(3);
    const text = JSON.stringify({ ...view.view, parts: rest });
    expect(text).not.toContain('Outpost');
    expect(text).not.toContain('"b"');
  });

  it('shows only the Commanders the viewer detected, in ID order', () => {
    const detection = detects({ a: ['c', 'b'], b: ['a'] });
    expect(partFor('a', detection)).toEqual({
      commanders: [
        { commanderId: 'b', number: 6, name: 'Outpost' },
        { commanderId: 'c', number: 1, name: 'Expedition' },
      ],
    });
    expect(partFor('b', detection)).toEqual({
      commanders: [{ commanderId: 'a', number: 3, name: 'Landfall' }],
    });
    expect(partFor('c', detection)).toEqual({ commanders: [] });
  });

  it('never lists the viewer, a Commander not in the galaxy, or one with no milestone', () => {
    const bare = withMilestones({ a: 2 });
    expect(knownMilestones(bare, 'a', detects({ a: ['a', 'b', 'zed'] }))).toEqual({
      commanders: [],
    });
  });

  it("keeps a Commander's award events from everyone else", () => {
    const award: GameEvent = {
      at: T0,
      gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
      kind: MILESTONE_AWARDED_EVENT,
      commanderId: 'b',
      data: { number: 6, id: 'outpost', name: 'Outpost', stage: 'sector' },
    };
    const visibility = gameRules({ dev: false }).eventVisibility;
    expect(eventsFor([award], 'a', state, visibility)).toEqual([]);
    expect(eventsFor([award], 'b', state, visibility)).toEqual([award]);
  });
});

describe('much weaker (AR-0114, 0059)', () => {
  const gap = tuning.milestones.muchWeakerGap.value;

  it('is a gap of 3 or more milestones below the attacker (Q90)', () => {
    expect(gap).toBe(3);
    expect(tuning.milestones.muchWeakerGap.source).toEqual({ question: 'Q90' });
  });

  it('matches the gap exactly', () => {
    for (let attacker = 1; attacker <= 21; attacker += 1) {
      for (let defender = 1; defender <= 21; defender += 1) {
        const s = withMilestones({ a: attacker, b: defender });
        expect(isMuchWeaker(s, 'a', 'b'), `${attacker} vs ${defender}`).toBe(
          attacker - defender >= gap,
        );
      }
    }
  });

  it('is not symmetric: the stronger side is never much weaker', () => {
    const s = withMilestones({ a: 9, b: 4 });
    expect(isMuchWeaker(s, 'a', 'b')).toBe(true);
    expect(isMuchWeaker(s, 'b', 'a')).toBe(false);
  });
});
