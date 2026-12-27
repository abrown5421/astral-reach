import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;

function view(notes: string[] = []) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START + 3_600_000,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 2 },
      self: { id: 'commander-a', joinedAt: START },
      devNotes: { notes, pendingTimers: [] },
    },
  };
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

  it('loads the Commander view and shows the top bar, panels, Bridge and feed', async () => {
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
    expect(within(bar).getByText('Expedition')).toBeDefined();
    const nav = screen.getByRole('navigation', { name: 'Panels' });
    expect(
      within(nav)
        .getByRole('link', { name: /Bridge/ })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(screen.getByRole('heading', { name: 'Bridge' })).toBeDefined();
    expect(screen.getByText('Commanders in this galaxy').nextSibling?.textContent).toBe('2');
    const feed = screen.getByRole('complementary', { name: 'Events' });
    expect(within(feed).getByText('Nothing has happened since you arrived.')).toBeDefined();
    expect(document.title).toBe('Bridge · Galaxy · Astral Reach');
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
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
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

  it('switches panels from the keyboard, lists the shortcuts, and ignores keys while typing', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}/nowhere`, signedIn());
    expect(await screen.findByText("There's no such panel.")).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '1' }));
    expect(await screen.findByRole('heading', { name: 'Bridge' })).toBeDefined();
    act(() => void fireEvent.keyDown(window, { key: '?' }));
    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(dialog).getByText('Open the Bridge')).toBeDefined();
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
