// The Milestones panel and the milestone event (AR-0116): progress matches the sim's criteria, the
// 2-of-3 rule is plain, the ladder shows all 21, and queued events show one at a time.
import {
  MILESTONES,
  MilestoneEventsPartSchema,
  MilestonesPartSchema,
  unlockName,
  unlocksAt,
  type MilestoneEventsPart,
  type MilestonesPart,
} from '@astral-reach/sim';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session, type Handler } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;
const HOUR = 3_600_000;
const NOW = START + 50 * HOUR;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const unlocks = (n: number) => unlocksAt(n).map((id) => ({ id, name: unlockName(id) }));
const crit = (criterion: object, value: number, target: number) => ({
  criterion,
  value,
  target,
  met: value >= target,
});

function milestonesPart(): MilestonesPart {
  return MilestonesPartSchema.parse({
    current: { number: 6, name: 'Outpost', stage: 'sector' },
    next: {
      number: 7,
      name: 'Colony',
      stage: 'sector',
      core: [crit({ measure: 'population', atLeast: 1500 }, 900, 1500)],
      coreMet: false,
      paths: {
        expansion: { criteria: [crit({ measure: 'holdings', atLeast: 3 }, 3, 3)], met: true },
        development: {
          criteria: [
            crit({ measure: 'structuresWeighted', atLeast: 25 }, 12, 25),
            crit({ measure: 'departmentsAtLevel', atLeast: 5, level: 2 }, 5, 5),
          ],
          met: false,
        },
        influence: {
          criteria: [crit({ measure: 'influencePartners', atLeast: 2 }, 2, 2)],
          met: true,
        },
      },
      pathsMet: 2,
      pathsNeeded: 2,
      unlocks: unlocks(7),
    },
    ladder: MILESTONES.map((m) => ({
      number: m.number,
      name: m.name,
      stage: m.stage,
      awardedAt: m.number <= 6 ? START + m.number * HOUR : null,
      unlocks: unlocks(m.number),
    })),
  });
}

function eventsPart(numbers: readonly number[]): MilestoneEventsPart {
  return MilestoneEventsPartSchema.parse({
    queue: numbers.map((n) => {
      const m = MILESTONES[n - 1];
      if (m === undefined) throw new Error(`no milestone ${n}`);
      return {
        number: n,
        id: m.id,
        name: m.name,
        stage: m.stage,
        at: START,
        unlocks: unlocks(n),
        schematic: null,
        translocatorReady: false,
        beat: null,
        text: `milestone-event:commander-a.milestone-${n}`,
        message: `milestone-ari-message:commander-a.milestone-${n}`,
      };
    }),
  });
}

function view(queue: readonly number[] = []) {
  const texts = Object.fromEntries(
    queue.flatMap((n) => [
      [
        `milestone-event:commander-a.milestone-${n}`,
        { text: `Milestone ${n} reached: event text.`, source: 'template' },
      ],
      [
        `milestone-ari-message:commander-a.milestone-${n}`,
        { text: `A.R.I. notes milestone ${n}.`, source: 'template' },
      ],
    ]),
  );
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts,
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      milestones: milestonesPart(),
      milestoneEvents: eventsPart(queue),
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

function setUp(queue: readonly number[] = [], extra: Record<string, Handler> = {}) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view(queue) }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(queue.slice(1)), events: [] }),
    ...extra,
  });
  renderApp(`/galaxy/${GALAXY_ID}/milestones`, signedIn());
  return api;
}

describe('the Milestones panel (AR-0116)', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the current milestone and the next one, criterion by criterion', async () => {
    setUp();
    const next = (
      await screen.findByRole('heading', { name: 'Next: Milestone 7, Colony' })
    ).closest('section') as HTMLElement;
    const core = within(next).getByRole('list', { name: 'Core requirement' });
    expect(within(core).getByRole('listitem').textContent).toBe(
      '·Population900 of 1,500 (not met)',
    );
    const development = within(next).getByRole('list', { name: 'Development path' });
    expect(
      within(development)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '·Structures (a Mark II counts 2, a Mark III 3)12 of 25 (not met)',
      '✓Departments at level 2 or higher5 of 5 (met)',
    ]);
    expect(within(next).getByRole('heading', { name: 'Expansion · Met' })).toBeDefined();
    expect(within(next).getByRole('heading', { name: 'Development' })).toBeDefined();
    expect(within(next).getByText(/No path is required: any 2 will do\./)).toBeDefined();
    expect(within(next).getByText('2 of 2 met.')).toBeDefined();
    expect(within(next).getByText('Department level 3, Shipyard, Fleets')).toBeDefined();
    expect(screen.getByText('6: Outpost')).toBeDefined();
  });

  it('lists all 21 on the ladder, awarded dates for those reached', async () => {
    setUp();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(21);
    expect(rows[0]?.textContent).toMatch(/^1ExpeditionVessel.+Bridge, System map, Departments$/);
    expect(rows[6]?.textContent).toMatch(/^7ColonySectorNot yet/);
    expect(rows[20]?.textContent).toContain('Galactic Empire title');
  });

  it('names the current milestone in the HUD bar', async () => {
    setUp();
    const bar = (await screen.findAllByRole('banner'))[0] as HTMLElement;
    await waitFor(() => expect(within(bar).getByText('Outpost')).toBeDefined());
  });
});

describe('the milestone event (AR-0116)', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows queued events one at a time, closing each with close-milestone-event', async () => {
    const user = userEvent.setup();
    let queue = [1, 2];
    const api = setUp(queue, {
      [VIEW_PATH]: () => Response.json({ view: view(queue) }),
      [`POST ${COMMANDS}`]: () => {
        queue = queue.slice(1);
        return Response.json({ view: view(queue), events: [] });
      },
    });
    const first = await screen.findByRole('dialog', { name: 'Milestone 1: Expedition' });
    expect(within(first).getByText('Milestone 1 reached: event text.')).toBeDefined();
    expect(within(first).getByText('A.R.I. notes milestone 1.')).toBeDefined();
    expect(
      within(within(first).getByRole('list', { name: 'Unlocked' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Bridge', 'System map', 'Departments']);
    await user.click(within(first).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
    expect(await api.to('POST', COMMANDS)[0]?.json()).toEqual({
      type: 'close-milestone-event',
      number: 1,
    });
    const second = await screen.findByRole('dialog', { name: 'Milestone 2: Survey' });
    await user.click(within(second).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await api.to('POST', COMMANDS)[1]?.json()).toEqual({
      type: 'close-milestone-event',
      number: 2,
    });
  });

  it('shows nothing when no event is open', async () => {
    setUp([]);
    await screen.findByRole('heading', { name: 'Next: Milestone 7, Colony' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
