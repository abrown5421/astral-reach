import { describe, expect, it } from 'vitest';
import { makeStore } from '../app/store';
import { sessionEnded } from '../auth/session';
import { eventText } from '../hud/event-text';
import { eventsReceived, FEED_LIMIT, reportReceived, selectFeed } from './feed';

const event = (kind: string, at: number, data: unknown = {}) => ({
  kind,
  data,
  at,
  gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
  commanderId: null,
});

describe('the event feed', () => {
  it('keeps events per galaxy, newest first, up to the limit', () => {
    const store = makeStore();
    store.dispatch(eventsReceived({ galaxyId: 'g1', events: [event('a', 1), event('b', 2)] }));
    store.dispatch(eventsReceived({ galaxyId: 'g2', events: [event('c', 3)] }));
    expect(selectFeed(store.getState(), 'g1').map((e) => e.kind)).toEqual(['b', 'a']);
    expect(selectFeed(store.getState(), 'g2').map((e) => e.kind)).toEqual(['c']);
    const many = Array.from({ length: FEED_LIMIT + 5 }, (_, i) => event('x', i));
    store.dispatch(eventsReceived({ galaxyId: 'g1', events: many }));
    expect(selectFeed(store.getState(), 'g1')).toHaveLength(FEED_LIMIT);
    expect(selectFeed(store.getState(), 'g1')[0]?.at).toBe(FEED_LIMIT + 4);
  });

  it('adds a report’s events once, newest first, and only newer ones later (AR-0098)', () => {
    const store = makeStore();
    const report = [event('a', 1), event('b', 2)];
    store.dispatch(reportReceived({ galaxyId: 'g1', events: report }));
    store.dispatch(reportReceived({ galaxyId: 'g1', events: report }));
    expect(selectFeed(store.getState(), 'g1').map((e) => e.kind)).toEqual(['b', 'a']);
    store.dispatch(reportReceived({ galaxyId: 'g1', events: [...report, event('c', 3)] }));
    expect(selectFeed(store.getState(), 'g1').map((e) => e.kind)).toEqual(['c', 'b', 'a']);
  });

  it('forgets everything when the session ends', () => {
    const store = makeStore();
    store.dispatch(eventsReceived({ galaxyId: 'g1', events: [event('a', 1)] }));
    store.dispatch(sessionEnded('signed-out'));
    expect(selectFeed(store.getState(), 'g1')).toEqual([]);
  });

  it('describes known kinds and falls back to the kind for the rest', () => {
    expect(eventText(event('dev-note-added', 1, { text: 'hi' }))).toEqual({
      text: 'Dev note added: hi',
      tone: 'info',
      cue: null,
    });
    expect(eventText(event('survey-complete', 1))).toEqual({
      text: 'Survey complete',
      tone: 'info',
      cue: null,
    });
  });
});
