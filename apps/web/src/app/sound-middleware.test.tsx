import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileApi } from '../account/profile-api';
import { viewApi } from '../galaxy/view-api';
import { sessionStarted } from '../auth/session';
import { setSoundPlayer, type SoundPlayer } from '../sound';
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

describe('sounds for the server’s answers', () => {
  let played: string[];
  beforeEach(() => {
    played = [];
    setSoundPlayer({
      play: (cue: string) => {
        played.push(cue);
        return Promise.resolve();
      },
      playBatch: () => Promise.resolve(),
    } as unknown as SoundPlayer);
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
});
