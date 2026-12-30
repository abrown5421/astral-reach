import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;

function view(notes: string[] = [], pendingTimers: { label: string; endsAt: number }[] = []) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START + 3_600_000,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 2 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      devNotes: { notes, pendingTimers },
    },
  };
}

/** An event from the "while you were away" report, `minutes` after the start. */
function awayEvent(kind: string, minutes: number, data: unknown = {}) {
  return {
    kind,
    data,
    at: START + minutes * 60_000,
    gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
    commanderId: 'commander-a',
  };
}

function withReport(events: readonly ReturnType<typeof awayEvent>[]) {
  const base = view();
  return { ...base, parts: { ...base.parts, report: { since: START, events } } };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;

describe('the HUD', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('opens a galaxy at the Overview: top bar, panels, the attention list, panel cards and feed', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const [bar] = await screen.findAllByRole('banner');
    if (bar === undefined) throw new Error('no top bar');
    expect(await within(bar).findByText('Commander Vale')).toBeDefined();
    expect(within(bar).getByText('bbbbbbbb')).toBeDefined();
    expect(within(bar).getByText(/^Year 1, month 1, day 1[67]/)).toBeDefined();
    // This view has no milestones part; the Milestones panel tests cover the named milestone.
    expect(within(bar).getByText('None yet')).toBeDefined();
    const nav = screen.getByRole('navigation', { name: 'Panels' });
    expect(
      within(nav)
        .getByRole('link', { name: /Overview/ })
        .getAttribute('aria-current'),
    ).toBe('page');
    const main = screen.getByRole('main', { name: 'Overview' });
    expect(main.dataset['depth']).toBe('overview');
    const trail = within(main).getByRole('navigation', { name: 'Trail' });
    expect(within(trail).getByText('Overview').getAttribute('aria-current')).toBe('page');
    const attention = within(main).getByRole('region', { name: 'Needs attention' });
    expect(within(attention).getByText('Nothing needs your attention.')).toBeDefined();
    const cards = within(main).getByRole('list', { name: 'Panels at a glance' });
    const bridge = within(cards).getByRole('region', { name: 'Bridge' });
    expect(within(bridge).getByText('2 Commanders in this galaxy.')).toBeDefined();
    const open = within(bridge).getByRole('link', { name: 'Open the Bridge' });
    expect(open.getAttribute('href')).toBe(`/galaxy/${GALAXY_ID}/bridge`);
    expect(open.getAttribute('aria-keyshortcuts')).toBe('1');
    const feed = screen.getByRole('complementary', { name: 'Events' });
    expect(within(feed).getByText('Nothing has happened since you arrived.')).toBeDefined();
    expect(document.title).toBe('Overview · Galaxy · Astral Reach');
  });

  it('surfaces time-critical items at the Overview, linking to where they are handled', async () => {
    fakeFetch({
      [VIEW_PATH]: () =>
        Response.json({ view: view([], [{ label: 'Calibration', endsAt: START + 7_200_000 }]) }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const attention = await screen.findByRole('region', { name: 'Needs attention' });
    const [item] = within(attention).getAllByRole('listitem');
    expect(item?.textContent).toContain('Dev timer running: Calibration');
    await userEvent.click(within(attention).getByRole('link', { name: 'Open the Bridge' }));
    expect(await screen.findByRole('main', { name: 'Bridge' })).toBeDefined();
  });

  it('goes one depth at a time, Overview to Focus to Detail, and the trail leads back up', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    await userEvent.click(await screen.findByRole('link', { name: 'Open the Bridge' }));

    const focus = await screen.findByRole('main', { name: 'Bridge' });
    expect(focus.dataset['depth']).toBe('focus');
    expect(document.title).toBe('Bridge · Galaxy · Astral Reach');
    expect(within(focus).getByText('Commanders in this galaxy').nextSibling?.textContent).toBe('2');
    let trail = within(focus).getByRole('navigation', { name: 'Trail' });
    expect(
      within(trail)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Overview', 'Bridge']);
    const details = within(focus).getByRole('navigation', { name: 'Detail views' });
    await userEvent.click(within(details).getByRole('link', { name: 'Galaxy record' }));

    const detail = await screen.findByRole('main', { name: 'Galaxy record' });
    expect(detail.dataset['depth']).toBe('detail');
    expect(document.title).toBe('Galaxy record · Bridge · Galaxy · Astral Reach');
    expect(within(detail).getByText('commander-a')).toBeDefined();
    trail = within(detail).getByRole('navigation', { name: 'Trail' });
    expect(
      within(trail)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Overview', 'Bridge', 'Galaxy record']);
    await userEvent.click(within(trail).getByRole('link', { name: 'Bridge' }));
    expect(await screen.findByRole('main', { name: 'Bridge' })).toBeDefined();
    trail = screen.getByRole('navigation', { name: 'Trail' });
    await userEvent.click(within(trail).getByRole('link', { name: 'Overview' }));
    expect(await screen.findByRole('main', { name: 'Overview' })).toBeDefined();
  });

  it('says so for a Detail view that does not exist, with a way back to its panel', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge/nowhere`, signedIn());
    expect(await screen.findByText("There's no such detail view.")).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to the Bridge' }).getAttribute('href')).toBe(
      `/galaxy/${GALAXY_ID}/bridge`,
    );
  });

  it('reaches the account from the top bar through the account menu', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const [bar] = await screen.findAllByRole('banner');
    if (bar === undefined) throw new Error('no top bar');
    expect(within(bar).queryByRole('link', { name: 'My galaxies' })).toBeNull();
    await userEvent.click(within(bar).getByRole('button', { name: 'Account menu' }));
    const menu = screen.getByRole('dialog', { name: 'Account menu' });
    await userEvent.click(within(menu).getByRole('link', { name: 'My galaxies' }));
    expect(await screen.findByRole('heading', { name: 'My galaxies' })).toBeDefined();
  });

  it('says so when the player has no Commander in the galaxy', async () => {
    fakeFetch({
      [VIEW_PATH]: () => apiError(404, 'NOT_FOUND'),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    expect(await screen.findByText('You have no Commander in this galaxy.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Back to my galaxies' })).toBeDefined();
  });

  it('sends a command and shows its events in the feed, newest first', async () => {
    let n = 0;
    const api = fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
      [`POST /api/galaxies/${GALAXY_ID}/commands`]: async (request) => {
        const { text } = (await request.json()) as { text: string };
        n++;
        return Response.json({
          view: view(n === 1 ? [text] : ['first', text]),
          events: [
            {
              kind: 'dev-note-added',
              data: { text },
              at: START + n,
              gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
              commanderId: 'commander-a',
            },
          ],
        });
      },
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge`, signedIn());
    const note = await screen.findByLabelText('Note');
    await userEvent.type(note, 'first');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await userEvent.type(note, 'second');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    const feed = screen.getByRole('complementary', { name: 'Events' });
    const items = await within(feed).findAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      expect.stringContaining('Dev note added: second'),
      expect.stringContaining('Dev note added: first'),
    ]);
    expect(await api.to('POST', `/api/galaxies/${GALAXY_ID}/commands`)[0]?.json()).toEqual({
      type: 'dev-note',
      text: 'first',
    });
  });

  it('shows the "while you were away" report, feeds its events once, and remembers a dismissal', async () => {
    localStorage.clear();
    const away = [
      awayEvent('dev-timer-fired', 10, { label: 'Survey' }),
      awayEvent('dev-timer-fired', 20, { label: 'Calibration' }),
      awayEvent('neglect-decay', 30, { holdingId: 'outpost-1' }),
    ];
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: withReport(away) }),
      'GET /api/me': () => Response.json(profile()),
    });
    const first = renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const report = await screen.findByRole('list', { name: 'While you were away' });
    expect(
      within(report)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Dev timer done: Calibration ×2', 'An outer holding was lost to neglect.']);
    const feed = screen.getByRole('list', { name: 'Events' });
    expect(within(feed).getAllByRole('listitem')).toHaveLength(3);
    // A refresh with the same report adds nothing more to the feed.
    expect(first.store.getState().feed.byGalaxy[GALAXY_ID]).toHaveLength(3);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('list', { name: 'While you were away' })).toBeNull();
    first.unmount();

    // A reload with the same events: the dismissal holds.
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    expect(await screen.findByRole('main', { name: 'Overview' })).toBeDefined();
    expect(screen.queryByRole('list', { name: 'While you were away' })).toBeNull();
  });

  it('keeps the report when a command returns a view that counts from this visit (AR-0116)', async () => {
    localStorage.clear();
    const away = [awayEvent('dev-timer-fired', 20, { label: 'Calibration' })];
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: withReport(away) }),
      'GET /api/me': () => Response.json(profile()),
      // The command's view counts from this visit: its report is empty.
      [`POST /api/galaxies/${GALAXY_ID}/commands`]: () => {
        const base = view(['first']);
        return Response.json({
          view: { ...base, parts: { ...base.parts, report: { since: START + 30, events: [] } } },
          events: [],
        });
      },
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge`, signedIn());
    await screen.findByRole('list', { name: 'While you were away' });
    await userEvent.type(await screen.findByLabelText('Note'), 'first');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await waitFor(() => expect(screen.getByText('first')).toBeDefined());
    const report = screen.getByRole('list', { name: 'While you were away' });
    expect(
      within(report)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Dev timer done: Calibration']);
  });

  it('caps a long report, with the rest in the feed', async () => {
    localStorage.clear();
    const away = Array.from({ length: 7 }, (_, i) => awayEvent(`kind-${i}`, i + 1));
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: withReport(away) }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    const report = await screen.findByRole('list', { name: 'While you were away' });
    expect(within(report).getAllByRole('listitem')).toHaveLength(5);
    const more = screen.getByRole('link', { name: '2 more in the feed' });
    expect(more.getAttribute('href')).toBe('#hud-feed-title');
    expect(
      within(screen.getByRole('list', { name: 'Events' })).getAllByRole('listitem'),
    ).toHaveLength(7);
  });

  it('switches panels from the keyboard, lists the shortcuts, and ignores keys while typing', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}/nowhere`, signedIn());
    expect(await screen.findByText("There's no such panel.")).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to the Overview' })).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '1' }));
    expect(await screen.findByRole('main', { name: 'Bridge' })).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '0' }));
    expect(await screen.findByRole('main', { name: 'Overview' })).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '1' }));
    expect(await screen.findByRole('main', { name: 'Bridge' })).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '?' }));
    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(dialog).getByText('Open the Bridge')).toBeDefined();
    expect(within(dialog).getByText('Go to the Overview')).toBeDefined();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.type(screen.getByLabelText('Note'), '?');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the view when a refresh fails, says so, and waits as Retry-After asks', async () => {
    let calls = 0;
    fakeFetch({
      [VIEW_PATH]: () => {
        calls++;
        if (calls === 1) return Response.json({ view: view() });
        const busy = apiError(429, 'RATE_LIMITED');
        busy.headers.set('Retry-After', '120');
        return busy;
      },
      'GET /api/me': () => Response.json(profile()),
    });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
      const [bar] = await screen.findAllByRole('banner');
      if (bar === undefined) throw new Error('no top bar');
      expect(within(bar).getByText(/^As of/)).toBeDefined();
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(calls).toBe(2);
      expect(screen.getByRole('heading', { name: 'Bridge' })).toBeDefined();
      expect(within(bar).getByText(/^Busy; trying again at/)).toBeDefined();
      await act(() => vi.advanceTimersByTimeAsync(119_000));
      expect(calls).toBe(2);
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      expect(calls).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
