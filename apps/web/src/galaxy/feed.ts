// The event feed (AR-0056): events this visit received from commands (and, later, dev actions and
// reports), per galaxy, newest first. The view itself carries no history, so the feed lasts until
// the page reloads; later epics decide which events are kept as reports.
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { GameEvent } from '@astral-reach/sim';
import { sessionEnded } from '../auth/session';

/** The most events kept per galaxy. */
export const FEED_LIMIT = 100;

export interface FeedEntry extends GameEvent {
  /** Unique within this visit, for list keys. */
  readonly id: string;
}

export interface FeedState {
  readonly byGalaxy: Readonly<Record<string, readonly FeedEntry[]>>;
  readonly nextId: number;
}

const initialState: FeedState = { byGalaxy: {}, nextId: 1 };

export const feedSlice = createSlice({
  name: 'feed',
  initialState,
  reducers: {
    eventsReceived(
      state,
      action: PayloadAction<{ galaxyId: string; events: readonly GameEvent[] }>,
    ) {
      const { galaxyId, events } = action.payload;
      if (events.length === 0) return;
      const added = events.map((event) => ({ ...event, id: `event-${state.nextId++}` }));
      const current = state.byGalaxy[galaxyId] ?? [];
      // Newest first: later events in one answer happened later.
      state.byGalaxy[galaxyId] = [...added.reverse(), ...current].slice(0, FEED_LIMIT);
    },
  },
  extraReducers: (builder) => {
    // A signed-out player's events don't carry over to the next one.
    builder.addCase(sessionEnded, () => initialState);
  },
});

export const { eventsReceived } = feedSlice.actions;

const NO_EVENTS: readonly FeedEntry[] = [];

export const selectFeed = (state: { readonly feed: FeedState }, galaxyId: string) =>
  state.feed.byGalaxy[galaxyId] ?? NO_EVENTS;
