// The Nutrillium panel (AR-0152): stock per behavior, containment, decay, venting and the vent
// order, and the boosts; an Overview warning when stock sits outside containment.
import { gameDays } from '@astral-reach/sim';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;
const NOW = START + 3_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const nutrillium = {
  behaviors: [
    {
      id: 'nt-4',
      number: 4,
      name: 'Echo',
      amount: 7,
      unstable: true,
      contained: 5,
      uncontained: 2,
      halfLife: gameDays(30),
    },
    {
      id: 'nt-9',
      number: 9,
      name: 'Jump',
      amount: 3,
      unstable: false,
      contained: 0,
      uncontained: 0,
      halfLife: null,
    },
  ],
  capacity: 5,
  used: 5,
  overCapacity: 2,
  ventOrder: 'keep',
  boosts: [
    {
      id: 'echo-scan-tuning',
      name: 'Scan Tuning',
      behavior: 'nt-4',
      amount: 0.1,
      systems: ['scan-board'],
      epic: 'E13',
      effect: 'Scan Point noise ×0.6 on the exotic band.',
      risk: null,
      taskKinds: ['place-scan'],
      affordable: true,
    },
    {
      id: 'anchor-lining',
      name: 'Containment Lining',
      behavior: 'nt-6',
      amount: 0.5,
      systems: ['containment'],
      epic: 'E14',
      effect: '+2 kg containment for 3 years.',
      risk: null,
      taskKinds: ['line-containment'],
      affordable: false,
    },
  ],
};

function view() {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 2, hour: 0, dayOfYear: 2 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      nutrillium,
    },
  };
}

function setUp(path = 'nutrillium') {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view() }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
  });
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  renderApp(`/galaxy/${GALAXY_ID}/${path}`, store);
  return api;
}

async function sent(api: ReturnType<typeof fakeFetch>) {
  await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
  return api.to('POST', COMMANDS)[0]?.json();
}

describe('the Nutrillium panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows each behavior’s stock, what containment holds and what decays outside it', async () => {
    setUp();
    const table = await screen.findByRole('table', { name: 'Stock by behavior' });
    const rows = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .slice(0, 5)
          .map((c) => c.textContent),
      );
    expect(rows).toEqual([
      ['NT-4 (Echo)', '7 kg', '5 kg', '2 kg', '30 days'],
      ['NT-9 (Jump)', '3 kg', 'Stable', '—', 'Never decays'],
    ]);
    expect(screen.getByText(/Containment: 5 kg of 5 kg in use\. 2 kg is outside it/)).toBeDefined();
  });

  it('vents an unstable behavior', async () => {
    const api = setUp();
    await userEvent.click(await screen.findByRole('button', { name: 'Vent all Echo' }));
    expect(await sent(api)).toEqual({ type: 'vent-nutrillium', behavior: 'nt-4' });
    expect(screen.queryByRole('button', { name: 'Vent all Jump' })).toBeNull();
  });

  it('sets the standing vent order', async () => {
    const api = setUp();
    await userEvent.selectOptions(await screen.findByLabelText('Vent order'), 'vent-overflow');
    expect(await sent(api)).toEqual({ type: 'set-vent-order', order: 'vent-overflow' });
  });

  it('lists the boosts and whether each is ready', async () => {
    setUp();
    const table = await screen.findByRole('table', { name: 'Boosts' });
    expect(within(table).getByText('Scan Tuning')).toBeDefined();
    expect(within(table).getByRole('cell', { name: 'Ready' })).toBeDefined();
    expect(within(table).getByText('Not enough stock')).toBeDefined();
  });

  it('warns at the Overview when stock sits outside containment', async () => {
    setUp('');
    expect(
      await screen.findByText(/2 kg of unstable Nutrillium is outside containment/),
    ).toBeDefined();
  });
});
