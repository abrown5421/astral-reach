// The event feed (AR-0056): events this visit received from commands and dev actions, and the "while
// you were away" report's events (AR-0098), per galaxy, newest first. The feed lasts until the page
// reloads; the report is how events from before the visit come back.
import { createSlice, type Draft, type PayloadAction } from '@reduxjs/toolkit';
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
  /** Per galaxy, the newest report event already in the feed (AR-0098). */
  readonly reportedUpTo: Readonly<Record<string, number>>;
}

const initialState: FeedState = { byGalaxy: {}, nextId: 1, reportedUpTo: {} };

/** The report events not yet in the feed. */
export function newReportEvents(
  state: { readonly feed: FeedState },
  galaxyId: string,
  events: readonly GameEvent[],
): GameEvent[] {
  const upTo = state.feed.reportedUpTo[galaxyId] ?? Number.NEGATIVE_INFINITY;
  return events.filter((event) => event.at > upTo);
}

function add(state: Draft<FeedState>, galaxyId: string, events: readonly GameEvent[]): void {
  const added = events.map((event) => ({ ...event, id: `event-${state.nextId++}` }));
  const current = state.byGalaxy[galaxyId] ?? [];
  // Newest first: later events in one answer happened later.
  state.byGalaxy[galaxyId] = [...added.reverse(), ...current].slice(0, FEED_LIMIT);
}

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
      add(state, galaxyId, events);
    },
    /** The report's events (oldest first): those not yet in the feed are added, once. */
    reportReceived(
      state,
      action: PayloadAction<{ galaxyId: string; events: readonly GameEvent[] }>,
    ) {
      const { galaxyId } = action.payload;
      const events = newReportEvents({ feed: state }, galaxyId, action.payload.events);
      const newest = events.at(-1);
      if (newest === undefined) return;
      add(state, galaxyId, events);
      state.reportedUpTo[galaxyId] = newest.at;
    },
  },
  extraReducers: (builder) => {
    // A signed-out player's events don't carry over to the next one.
    builder.addCase(sessionEnded, () => initialState);
  },
});

export const { eventsReceived, reportReceived } = feedSlice.actions;

const NO_EVENTS: readonly FeedEntry[] = [];

export const selectFeed = (state: { readonly feed: FeedState }, galaxyId: string) =>
  state.feed.byGalaxy[galaxyId] ?? NO_EVENTS;
