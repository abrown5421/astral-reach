import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileApi } from '../account/profile-api';
import { viewApi } from '../galaxy/view-api';
import { sessionStarted } from '../auth/session';
import { setSoundPlayer, SoundPlayer, type CueId } from '../sound';
import { ToastProvider, useToast, type ToastInput } from '../ui';
import { eventsReceived, reportReceived } from '../galaxy/feed';
import { COMMAND_CUES, commandCue } from './sound-middleware';
import { makeStore } from './store';
import { apiError, fakeFetch, GALAXY_ID, profile, session } from './test-fetch';
import { renderApp } from './test-render';
import { screenWidth } from './test-screen';

const START = 1_767_225_600_000;
const COMMANDS = `POST /api/galaxies/${GALAXY_ID}/commands`;

function view(notes: string[] = []) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START,
    gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      devNotes: { notes, pendingTimers: [] },
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

describe('sounds for the server’s answers', () => {
  let played: string[];
  let batches: number;
  beforeEach(() => {
    played = [];
    batches = 0;
    // The real batch rule (only the highest-priority cue) over a recording `play`.
    const fake = {
      play: (cue: string) => {
        played.push(cue);
        return Promise.resolve();
      },
      playBatch(cues: readonly (CueId | null)[]) {
        batches++;
        return SoundPlayer.prototype.playBatch.call(this as unknown as SoundPlayer, cues);
      },
    };
    setSoundPlayer(fake as unknown as SoundPlayer);
  });
  afterEach(() => {
    setSoundPlayer(null);
    vi.unstubAllGlobals();
  });

  it('plays ui-confirm once when a command is accepted', async () => {
    fakeFetch({ [COMMANDS]: () => Response.json({ view: view(['hi']), events: [] }) });
    const store = signedIn();
    await store.dispatch(
      viewApi.endpoints.sendCommand.initiate({
        galaxyId: GALAXY_ID,
        command: { type: 'dev-note', text: 'hi' },
      }),
    );
    expect(played).toEqual(['ui-confirm']);
  });

  it('plays ui-error once when a command is rejected or the answer is invalid', async () => {
    fakeFetch({ [COMMANDS]: () => apiError(422, 'COMMAND_REJECTED') });
    const store = signedIn();
    const command = { type: 'dev-note', text: 'hi' } as const;
    await store.dispatch(viewApi.endpoints.sendCommand.initiate({ galaxyId: GALAXY_ID, command }));
    expect(played).toEqual(['ui-error']);
    fakeFetch({ [COMMANDS]: () => Response.json({ nonsense: true }) });
    await store.dispatch(viewApi.endpoints.sendCommand.initiate({ galaxyId: GALAXY_ID, command }));
    expect(played).toEqual(['ui-error', 'ui-error']);
  });

  it('plays a command type’s own cue instead of ui-confirm when the map names one', () => {
    const cues = COMMAND_CUES as Record<string, string>;
    cues['PlotCourse'] = 'travel-plot-course';
    try {
      expect(commandCue({ galaxyId: GALAXY_ID, command: { type: 'PlotCourse' } })).toBe(
        'travel-plot-course',
      );
      expect(commandCue({ galaxyId: GALAXY_ID, command: { type: 'dev-note' } })).toBe('ui-confirm');
      expect(commandCue(undefined)).toBe('ui-confirm');
    } finally {
      delete cues['PlotCourse'];
    }
  });

  it('plays nothing for queries, even failed ones', async () => {
    fakeFetch({ 'GET /api/me': () => apiError(500, 'INTERNAL') });
    const store = signedIn();
    await store.dispatch(profileApi.endpoints.profile.initiate(undefined));
    expect(played).toEqual([]);
  });

  it('plays only the answer’s cue when a command’s button is pressed, not a click as well', async () => {
    screenWidth(false);
    fakeFetch({
      [`GET /api/galaxies/${GALAXY_ID}/view`]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
      [COMMANDS]: () => Response.json({ view: view(['first']), events: [] }),
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge`, signedIn());
    await userEvent.type(await screen.findByLabelText('Note'), 'first');
    played = [];
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(await screen.findByText('first')).toBeDefined();
    expect(played).toEqual(['ui-confirm']);
  });

  it('plays events that arrive together as one batch: only the highest-priority cue', () => {
    const store = signedIn();
    const at = (kind: string, data: unknown = {}) => ({
      kind,
      data,
      at: START,
      gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
      commanderId: null,
    });
    store.dispatch(
      eventsReceived({
        galaxyId: GALAXY_ID,
        events: [at('dev-timer-fired', { label: 'A' }), at('dev-timer-fired', { label: 'B' })],
      }),
    );
    expect(played).toEqual(['notify-timer-complete']);
    store.dispatch(
      eventsReceived({
        galaxyId: GALAXY_ID,
        events: [at('dev-timer-fired'), at('commander-ownerless'), at('dev-note-added')],
      }),
    );
    expect(played).toEqual(['notify-timer-complete', 'notify-warning']);
    store.dispatch(eventsReceived({ galaxyId: GALAXY_ID, events: [at('dev-note-added')] }));
    store.dispatch(eventsReceived({ galaxyId: GALAXY_ID, events: [] }));
    expect(played).toHaveLength(2);
    expect(batches).toBe(3);
  });

  it('plays a report’s new events as one batch, once (AR-0098)', () => {
    const store = signedIn();
    const at = (kind: string, minutes: number) => ({
      kind,
      data: {},
      at: START + minutes,
      gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
      commanderId: 'commander-a',
    });
    const report = [at('dev-timer-fired', 1), at('neglect-decay', 2)];
    store.dispatch(reportReceived({ galaxyId: GALAXY_ID, events: report }));
    expect(played).toEqual(['notify-warning']);
    // The same report again (a refresh) plays nothing; a newer event plays on its own.
    store.dispatch(reportReceived({ galaxyId: GALAXY_ID, events: report }));
    store.dispatch(
      reportReceived({ galaxyId: GALAXY_ID, events: [...report, at('dev-timer-fired', 3)] }),
    );
    expect(played).toEqual(['notify-warning', 'notify-timer-complete']);
    expect(batches).toBe(2);
  });

  it('plays nothing when the HUD first loads the view, events and all', async () => {
    screenWidth(false);
    fakeFetch({
      [`GET /api/galaxies/${GALAXY_ID}/view`]: () => Response.json({ view: view(['old note']) }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge`, signedIn());
    expect(await screen.findByText('old note')).toBeDefined();
    expect(played).toEqual([]);
    expect(batches).toBe(0);
  });

  it('plays a toast’s cue by tone, its own cue, or none', async () => {
    const toasts: ToastInput[] = [
      { title: 'Info' },
      { title: 'Saved', tone: 'success' },
      { title: 'Careful', tone: 'warning' },
      { title: 'Broken', tone: 'danger' },
      { title: 'Quiet', tone: 'danger', cue: null },
      { title: 'Own', cue: 'progress-unlock' },
    ];
    function Show() {
      const show = useToast();
      return (
        <button type="button" onClick={() => toasts.forEach(show)}>
          Show all
        </button>
      );
    }
    render(
      <ToastProvider>
        <Show />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(await screen.findByText('Own')).toBeDefined();
    expect(played).toEqual([
      'notify-general',
      'notify-general',
      'notify-warning',
      'notify-critical',
      'progress-unlock',
    ]);
  });
});
