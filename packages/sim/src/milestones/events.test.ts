// Milestone events (AR-0115): awards queue in order and close one at a time, every milestone
// renders both texts, the story-beat hooks are empty, and the Translocator pieces are named.

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import { GALAXY_DOCUMENT, type GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { migrate } from '../storage/index.js';
import { departmentsGalaxy, send, T0, type DepartmentsWorld } from '../testing/departments-kit.js';
import { renderTemplate, TEMPLATES, textSeed, textSlot } from '../text/index.js';
import { viewFor } from '../views/index.js';
import {
  ariMilestoneMessage,
  MILESTONE_STORY_BEATS,
  milestoneEventFacts,
  milestoneEventQueue,
  milestoneEventsPart,
  milestoneEventSubject,
  milestoneEventText,
  milestoneEventTexts,
  MILESTONES,
  milestonesOf,
  storyBeat,
  unlockName,
  UNLOCKS,
  unlocksAt,
  type MilestoneEventsPart,
  type MilestoneNumber,
} from './index.js';

const rules = gameRules({ dev: true });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

/** Awards Commander `a` every milestone up to `number` (dev action), at `now`. */
function award(state: GalaxyState, number: number, now = T0): GalaxyState {
  const result = applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-milestone', commanderId: 'a', number },
    { now },
  );
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}

const close = (state: GalaxyState, number: number, now = T0 + 1) =>
  send(world, state, { type: 'close-milestone-event', number }, now);

const queued = (state: GalaxyState) => milestoneEventQueue(state, 'a').map((m) => m.number);

describe('the milestone event queue (AR-0115)', () => {
  it('queues several awards in order and closes them one at a time', () => {
    let state = award(departmentsGalaxy('events'), 3);
    expect(queued(state)).toEqual([1, 2, 3]);
    const first = close(state, 1);
    if (!first.ok) throw new Error(first.rejection.message);
    // Closing is presentation: nothing joins the event log.
    expect(first.events.filter((e) => e.kind.startsWith('milestone'))).toEqual([]);
    state = first.state;
    expect(queued(state)).toEqual([2, 3]);
    // More awards join the end of the queue.
    state = award(state, 5, T0 + 2);
    expect(queued(state)).toEqual([2, 3, 4, 5]);
    for (const n of [2, 3, 4, 5]) {
      const closed = close(state, n, T0 + 3);
      if (!closed.ok) throw new Error(closed.rejection.message);
      state = closed.state;
    }
    expect(queued(state)).toEqual([]);
    expect(milestonesOf(state, 'a')).toMatchObject({ closed: 5 });
    // Closing never removes an award.
    expect(milestonesOf(state, 'a').awarded.map((m) => m.number)).toEqual([1, 2, 3, 4, 5]);
  });

  it('closes only the first open event, and nothing when none is open', () => {
    const state = award(departmentsGalaxy('events-order'), 2);
    expect(close(state, 2)).toMatchObject({ ok: false, rejection: { code: 'CONFLICT' } });
    const done = close(state, 1);
    if (!done.ok) throw new Error(done.rejection.message);
    // A second device closing the same event again is refused, not applied to the next one.
    expect(close(done.state, 1)).toMatchObject({ ok: false, rejection: { code: 'CONFLICT' } });
    const last = close(done.state, 2);
    if (!last.ok) throw new Error(last.rejection.message);
    expect(close(last.state, 3)).toMatchObject({ ok: false, rejection: { code: 'NOT_FOUND' } });
  });

  it("keeps each Commander's queue to themselves", () => {
    const state = award(departmentsGalaxy('events-two', ['a', 'b']), 2);
    // Placed directly, b has Expedition from the first check, in a queue of their own.
    expect(milestoneEventQueue(state, 'b').map((m) => m.number)).toEqual([1]);
    const fromB = send(world, state, { type: 'close-milestone-event', number: 1 }, T0 + 1, 'b');
    if (!fromB.ok) throw new Error(fromB.rejection.message);
    expect(milestoneEventQueue(fromB.state, 'b')).toEqual([]);
    expect(queued(fromB.state)).toEqual([1, 2]);
  });
});

describe('the milestoneEvents view part', () => {
  it('lists the open events with their unlocks, slots, piece and beat', () => {
    const state = award(departmentsGalaxy('events-view'), 6, T0 + 5);
    const view = viewFor(state, 'a', T0 + 5, rules.views);
    if (!view.ok) throw new Error(view.error.message);
    const part = view.view.parts['milestoneEvents'] as MilestoneEventsPart;
    expect(part.queue.map((e) => e.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(part.queue[5]).toEqual({
      number: 6,
      id: 'outpost',
      name: 'Outpost',
      stage: 'sector',
      at: T0 + 5,
      unlocks: [
        { id: 'sector-map', name: 'Sector map' },
        { id: 'holdings', name: 'Holdings' },
        { id: 'governors', name: 'Governors' },
        { id: 'supply-routes', name: 'Supply Routes' },
        { id: 'genetics', name: 'Genetics' },
        { id: 'survey-capability-3', name: 'Survey Capability tier 3' },
      ],
      schematic: null,
      translocatorReady: false,
      beat: null,
      text: 'milestone-event:a.milestone-6',
      message: 'milestone-ari-message:a.milestone-6',
    });
  });

  it('carries both texts of every open event inline, in the same slots', () => {
    const state = award(departmentsGalaxy('events-texts'), 3);
    const requests = milestoneEventTexts(state, 'a', T0);
    const slots = requests.map((r) => `${r.slot.textType}:${r.slot.subjectId}`);
    const part = milestoneEventsPart(state, 'a');
    expect(slots).toEqual(part.queue.flatMap((e) => [e.text, e.message]));
    expect(rules.inlineTexts(state, 'a', T0).map((r) => r.slot.subjectId)).toEqual(
      expect.arrayContaining(['a.milestone-1', 'a.milestone-3']),
    );
  });

  it('leaves out the text slots for an ID that cannot be a subject', () => {
    expect(milestoneEventSubject('a b', 1)).toBeNull();
    expect(milestoneEventSubject('commander-7', 12)).toBe('commander-7.milestone-12');
  });
});

describe('milestone event text', () => {
  const seed = (type: string, subject: string) =>
    textSeed(departmentsGalaxy('events-render').seed, textSlot(type, subject));

  it('renders both templates for every milestone', () => {
    for (const m of MILESTONES) {
      const facts = milestoneEventFacts(m.number);
      for (const subject of ['a.milestone-x', 'b.milestone-x', 'c.milestone-x']) {
        const event = renderTemplate(
          milestoneEventText,
          facts,
          seed('milestone-event', subject),
          5,
          TEMPLATES,
        );
        expect(event, m.name).toContain(m.name);
        expect(event).not.toContain('{');
        const message = renderTemplate(
          ariMilestoneMessage,
          facts,
          seed('milestone-ari-message', subject),
          5,
          TEMPLATES,
        );
        expect(message, m.name).toMatch(/A\.R\.I\.|Astral Reach Institute/);
        expect(message).not.toContain('{');
      }
    }
  });

  it('names the Translocator Schematic piece at 16, 19 and 20; the Translocator at 20', () => {
    const pieces: Record<number, string> = { 16: 'first', 19: 'second', 20: 'third' };
    for (const m of MILESTONES) {
      const facts = milestoneEventFacts(m.number);
      const text = renderTemplate(
        milestoneEventText,
        facts,
        seed('milestone-event', 'a'),
        5,
        TEMPLATES,
      );
      const piece = pieces[m.number];
      if (piece === undefined) {
        expect(text, m.name).not.toContain('Translocator');
      } else {
        expect(text, m.name).toContain(`${piece} piece`);
        expect(unlocksAt(m.number)).toContain(
          `translocator-schematic-${Object.keys(pieces).indexOf(String(m.number)) + 1}`,
        );
      }
      expect(text.includes('Translocator can now be built'), m.name).toBe(m.number === 20);
    }
  });

  it('marks the start of each interface stage', () => {
    const starts = MILESTONES.filter((m) => milestoneEventFacts(m.number).stageReached).map(
      (m) => m.number,
    );
    expect(starts).toEqual([3, 6, 17]);
  });
});

describe('unlock names', () => {
  it('names every registered unlock', () => {
    for (const u of UNLOCKS) expect(unlockName(u.id), u.id).toMatch(/^[A-Z]/);
    expect(() => unlockName('warp-gate')).toThrow('no name');
  });
});

describe('story beats (49i, M4)', () => {
  it('have a hook on every milestone, all empty until E34', () => {
    expect(Object.keys(MILESTONE_STORY_BEATS).map(Number)).toEqual(MILESTONES.map((m) => m.number));
    for (const m of MILESTONES) expect(storyBeat(m.number as MilestoneNumber)).toBeNull();
  });
});

describe('galaxy document version 11', () => {
  it('migrates version 10: every award waits to be seen', () => {
    const current = departmentsGalaxy('events-migrate', ['a', 'b']);
    const v10 = {
      ...current,
      schemaVersion: 10,
      milestones: {
        a: { awarded: [{ number: 1, at: T0 }] },
        b: {
          awarded: [
            { number: 1, at: T0 },
            { number: 2, at: T0 + 1 },
          ],
        },
      },
    };
    const migrated = migrate(GALAXY_DOCUMENT, v10);
    expect(migrated).toMatchObject({ ok: true, fromVersion: 10 });
    if (!migrated.ok) return;
    expect(migrated.value.schemaVersion).toBe(GALAXY_DOCUMENT.currentVersion);
    expect(migrated.value.milestones).toEqual({
      a: { awarded: [{ number: 1, at: T0 }], closed: 0 },
      b: {
        awarded: [
          { number: 1, at: T0 },
          { number: 2, at: T0 + 1 },
        ],
        closed: 0,
      },
    });
  });
});
