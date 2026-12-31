import { CURRENT_GENERATOR_VERSION, GALAXY_DOCUMENT } from '@astral-reach/sim';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session, type Handler } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;
const GAME_DATE = { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 };
const OTHER_ACCOUNT = `account-${'c'.repeat(32)}`;

function view() {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START + 3_600_000,
    gameDate: GAME_DATE,
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      devNotes: { notes: [], pendingTimers: [] },
    },
  };
}

function clock(offset = 0) {
  return {
    realTime: START,
    offset,
    serverTime: START + offset,
    galaxy: { galaxyId: GALAXY_ID, gameDate: GAME_DATE },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

const SCENARIOS = {
  scenarios: [
    { name: 'fresh-start', description: 'One Commander, just arrived.', problem: null },
    { name: 'broken-one', description: null, problem: 'Its commands no longer apply.' },
  ],
};

function routes(extra: Record<string, Handler> = {}): Record<string, Handler> {
  return {
    [`GET /api/galaxies/${GALAXY_ID}/view`]: () => Response.json({ view: view() }),
    'GET /api/me': () => Response.json(profile()),
    'GET /api/dev/clock': () => Response.json(clock()),
    'GET /api/dev/scenarios': () => Response.json(SCENARIOS),
    'GET /api/dev/galaxies': () => Response.json({ galaxies: [] }),
    ...extra,
  };
}

async function openPanel() {
  await userEvent.click(await screen.findByRole('button', { name: /^Debug/ }));
  return screen.getByRole('complementary', { name: 'Debug panel' });
}

describe('the debug panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens and closes with the backquote key, but not while typing', async () => {
    fakeFetch(routes());
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    await screen.findByRole('button', { name: /^Debug/ });
    // The panel adds its key listener in an effect, which can run after the button appears
    // (AR-0371): press until it opens, checking first so a press never closes it again.
    const panel = await waitFor(() => {
      if (screen.queryByRole('complementary', { name: 'Debug panel' }) === null) {
        fireEvent.keyDown(window, { key: '`' });
      }
      return screen.getByRole('complementary', { name: 'Debug panel' });
    });
    const field = within(panel).getByLabelText('Dev account ID');
    fireEvent.keyDown(field, { key: '`' });
    expect(screen.getByRole('complementary', { name: 'Debug panel' })).toBeDefined();
    fireEvent.keyDown(window, { key: '`' });
    expect(screen.queryByRole('complementary', { name: 'Debug panel' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /^Debug/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary', { name: 'Debug panel' })).toBeNull();
  });

  it('shows the clock and skips real or game time', async () => {
    let offset = 0;
    const api = fakeFetch(
      routes({
        'GET /api/dev/clock': () => Response.json(clock(offset)),
        'POST /api/dev/clock/skip': () => {
          offset += 6 * 3_600_000;
          return Response.json(clock(offset));
        },
      }),
    );
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const panel = await openPanel();
    expect(await within(panel).findByText('none')).toBeDefined();
    expect(new URL(api.to('GET', '/api/dev/clock')[0]?.url ?? '').search).toBe(
      `?galaxyId=${GALAXY_ID}`,
    );
    const views = () => api.to('GET', `/api/galaxies/${GALAXY_ID}/view`).length;
    const before = views();
    await userEvent.click(within(panel).getByRole('button', { name: '+6 hours' }));
    expect(await within(panel).findByText('6.00 hours')).toBeDefined();
    expect(await api.to('POST', '/api/dev/clock/skip')[0]?.json()).toEqual({ real: { hours: 6 } });
    await waitFor(() => expect(views()).toBeGreaterThan(before));

    await userEvent.type(within(panel).getByLabelText('Amount'), '2');
    await userEvent.selectOptions(within(panel).getByLabelText('Unit'), 'days');
    await userEvent.click(within(panel).getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(api.to('POST', '/api/dev/clock/skip')).toHaveLength(2));
    expect(await api.to('POST', '/api/dev/clock/skip')[1]?.json()).toEqual({ game: { days: 2 } });
  });

  it('loads a scenario and signs in as one of its Commanders', async () => {
    const api = fakeFetch(
      routes({
        'POST /api/dev/scenarios/fresh-start/load': () =>
          Response.json({
            scenario: 'fresh-start',
            galaxyId: GALAXY_ID,
            replaced: true,
            startedAt: START,
            serverTime: START,
            skippedMs: 0,
            gameDate: GAME_DATE,
            commanders: [
              {
                label: 'vale',
                commanderId: 'commander-a',
                accountId: OTHER_ACCOUNT,
                displayName: 'Commander Vale',
              },
            ],
          }),
        'POST /api/dev/sign-in-as': () =>
          Response.json({ ...session('token-2'), accountId: OTHER_ACCOUNT }),
      }),
    );
    const { store } = renderApp('/galaxies', signedIn());
    const panel = await openPanel();
    expect(await within(panel).findByText('Its commands no longer apply.')).toBeDefined();
    expect(
      within(panel).getByRole('button', { name: 'Load broken-one' }).hasAttribute('disabled'),
    ).toBe(true);
    await userEvent.click(within(panel).getByRole('button', { name: 'Load fresh-start' }));
    const loaded = await within(panel).findByText(/^Loaded fresh-start into/);
    await userEvent.click(
      within(loaded.parentElement ?? panel).getByRole('button', {
        name: 'vale (Commander Vale)',
      }),
    );
    await waitFor(() => expect(store.getState().session).toMatchObject({ status: 'signed-in' }));
    await waitFor(() =>
      expect(store.getState().session).toMatchObject({
        accessToken: 'token-2',
        accountId: OTHER_ACCOUNT,
      }),
    );
    expect(await api.to('POST', '/api/dev/sign-in-as')[0]?.json()).toEqual({
      accountId: OTHER_ACCOUNT,
    });
    expect(await screen.findByRole('heading', { name: 'Bridge' })).toBeDefined();
    // The panel remembers the scenario's accounts for "Sign in as".
    expect(
      within(screen.getByRole('complementary', { name: 'Debug panel' })).getByRole('button', {
        name: 'vale (commander-a)',
      }),
    ).toBeDefined();
  });

  it('builds a form for each dev action from its schema and runs it', async () => {
    const api = fakeFetch(
      routes({
        [`POST /api/dev/galaxies/${GALAXY_ID}/actions`]: () =>
          Response.json({
            view: view(),
            events: [
              {
                kind: 'dev-note-added',
                data: { text: 'hello' },
                at: START,
                gameDate: GAME_DATE,
                commanderId: 'commander-a',
              },
            ],
          }),
      }),
    );
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const panel = await openPanel();
    await screen.findByRole('heading', { name: 'Bridge' });
    const note = within(panel).getByRole('form', { name: 'add-dev-note' });
    await waitFor(() =>
      expect(within(note).getByLabelText<HTMLInputElement>('commanderId').value).toBe(
        'commander-a',
      ),
    );
    const unlock = within(panel).getByRole('form', { name: 'grant-dev-unlock' });
    expect(within(unlock).getByLabelText('stage (optional)').tagName).toBe('SELECT');
    expect(within(unlock).getByLabelText('unlock (optional)').tagName).toBe('INPUT');

    await userEvent.type(within(note).getByLabelText('text'), 'hello');
    await userEvent.click(within(note).getByRole('button', { name: 'Run add-dev-note' }));
    expect(await within(note).findByText('Done. Events: dev-note-added.')).toBeDefined();
    expect(await api.to('POST', `/api/dev/galaxies/${GALAXY_ID}/actions`)[0]?.json()).toEqual({
      type: 'add-dev-note',
      commanderId: 'commander-a',
      text: 'hello',
    });
    const feed = screen.getByRole('complementary', { name: 'Events' });
    expect(await within(feed).findByText(/Dev note added: hello/)).toBeDefined();
  });

  it('shows the raw galaxy state and resets the galaxy after confirming', async () => {
    const state = {
      schemaVersion: GALAXY_DOCUMENT.currentVersion,
      generatorVersion: CURRENT_GENERATOR_VERSION,
      templateVersion: 1,
      galaxyId: GALAXY_ID,
      seed: [1, 2, 3, 4],
      createdAt: START,
      advancedTo: START,
      stateVersion: 0,
      sequence: 0,
      commanders: {},
      changes: {},
      timers: [],
      enrollment: { status: 'closed', windowEndsAt: START, closedAt: START },
      eventLogs: {},
      departments: {},
      tasks: {},
      milestones: {},
      favor: {},
      civilizations: {},
      history: [],
      knowledge: {},
      artifacts: {},
      scans: {},
      nutrillium: {},
      vessels: {},
      jumpDrives: {},
      residualOre: {},
      stockpiles: {},
      faces: {},
      refinery: {},
      stores: {},
      passengers: {},
      hunting: {},
      injuries: {},
      outbreaks: {},
      medicine: {},
    };
    const api = fakeFetch(
      routes({
        [`GET /api/dev/galaxies/${GALAXY_ID}/state`]: () =>
          Response.json({ galaxyId: GALAXY_ID, serverTime: START, state }),
        [`POST /api/dev/galaxies/${GALAXY_ID}/reset`]: () =>
          Response.json({
            galaxyId: GALAXY_ID,
            scenario: 'fresh-start',
            createdAt: START,
            serverTime: START,
            commanders: [{ commanderId: 'commander-a', accountId: OTHER_ACCOUNT }],
          }),
      }),
    );
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const panel = await openPanel();
    await userEvent.click(await within(panel).findByRole('button', { name: 'Load the raw state' }));
    expect(await within(panel).findByText('stateVersion:')).toBeDefined();
    expect(within(panel).getByRole('button', { name: 'Reload the raw state' })).toBeDefined();

    await userEvent.click(within(panel).getByRole('button', { name: 'Reset the galaxy…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the galaxy?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
    expect(await within(panel).findByText('Reset from fresh-start.')).toBeDefined();
    expect(api.to('POST', `/api/dev/galaxies/${GALAXY_ID}/reset`)).toHaveLength(1);
    expect(within(panel).getByRole('button', { name: 'commander-a (commander-a)' })).toBeDefined();
  });
});
