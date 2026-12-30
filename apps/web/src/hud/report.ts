// The "while you were away" report (AR-0098; 0096 Y7): what resolved since the Commander's last
// visit, from the view's `report` part. There are no notifications (0036): the report is how an
// absent Commander catches up.
// - Lines group events by kind, oldest kind first; each shows its latest event's text and a count.
//   At most `REPORT_LINES` lines show; the rest are "more in the feed".
// - Its events go into the event feed once, as one batch (one cue, 0122).
// - It holds the events it has shown until they're dismissed: a later view (say, the one a command
//   returns) counts from this visit and reports nothing, but the report stays (AR-0116).
// - Dismissing it remembers the newest event it showed, in localStorage, so the same events never
//   show again here (another browser shows them once more).
import { ReportPartSchema, type GameEvent } from '@astral-reach/sim';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { reportReceived } from '../galaxy/feed';
import type { LoadedView } from '../galaxy/view-api';
import type { Tone } from '../ui';
import { eventText } from './event-text';

/** The most lines the report shows. */
export const REPORT_LINES = 5;

export interface ReportLine {
  readonly kind: string;
  /** The latest event's text. */
  readonly text: string;
  readonly tone: Tone;
  readonly count: number;
}

/** The report's lines (one per event kind, at most `limit`) and how many events didn't fit. */
export function reportLines(
  events: readonly GameEvent[],
  limit = REPORT_LINES,
): { readonly lines: readonly ReportLine[]; readonly more: number } {
  const groups = new Map<string, { latest: GameEvent; count: number }>();
  for (const event of events) {
    const group = groups.get(event.kind);
    if (group === undefined) groups.set(event.kind, { latest: event, count: 1 });
    else groups.set(event.kind, { latest: event, count: group.count + 1 });
  }
  const all = [...groups.entries()].map(([kind, { latest, count }]) => {
    const { text, tone } = eventText(latest);
    return { kind, text, tone, count };
  });
  const lines = all.slice(0, limit);
  const shown = lines.reduce((sum, line) => sum + line.count, 0);
  return { lines, more: events.length - shown };
}

const storageKey = (galaxyId: string, commanderId: string) =>
  `astral-reach:report-dismissed:${galaxyId}:${commanderId}`;

/** The newest event time this browser dismissed, or 0. */
export function readDismissed(galaxyId: string, commanderId: string): number {
  try {
    const raw = Number(localStorage.getItem(storageKey(galaxyId, commanderId)));
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

function writeDismissed(galaxyId: string, commanderId: string, at: number): void {
  try {
    localStorage.setItem(storageKey(galaxyId, commanderId), String(at));
  } catch {
    // Storage is full or blocked: the report may show these events again after a reload.
  }
}

const NO_EVENTS: readonly GameEvent[] = [];

const eventKey = (e: GameEvent) =>
  `${e.at}|${e.kind}|${e.commanderId ?? ''}|${JSON.stringify(e.data)}`;

/** The events of both lists, each once, oldest first. */
export function mergeReportEvents(
  held: readonly GameEvent[],
  fresh: readonly GameEvent[],
): readonly GameEvent[] {
  if (fresh.length === 0) return held;
  const keys = new Set(held.map(eventKey));
  const added = fresh.filter((e) => !keys.has(eventKey(e)));
  if (added.length === 0) return held;
  return [...held, ...added].sort((a, b) => a.at - b.at);
}

export interface Report {
  /** The events not yet dismissed, oldest first; empty when there's nothing to report. */
  readonly events: readonly GameEvent[];
  readonly dismiss: () => void;
}

/** The report for the loaded view: what to show, feeding its events into the feed once. */
export function useReport(galaxyId: string, loaded: LoadedView): Report {
  const dispatch = useDispatch();
  const commanderId = loaded.view.commanderId;
  const [dismissed, setDismissed] = useState(() => readDismissed(galaxyId, commanderId));
  const key = `${galaxyId}:${commanderId}`;
  const part = ReportPartSchema.safeParse(loaded.view.parts['report']);
  const fresh = part.success ? part.data.events : null;
  const [held, setHeld] = useState<{ key: string; events: readonly GameEvent[] }>({
    key,
    events: [],
  });
  const before = held.key === key ? held.events : NO_EVENTS;
  const all = useMemo(() => mergeReportEvents(before, fresh ?? []), [before, fresh]);
  // New events join the held ones (React's "adjust state while rendering"; it settles at once).
  if (all !== before) setHeld({ key, events: all });
  const events = useMemo(() => all.filter((event) => event.at > dismissed), [all, dismissed]);

  useEffect(() => {
    if (events.length > 0) dispatch(reportReceived({ galaxyId, events }));
  }, [dispatch, galaxyId, events]);

  return {
    events,
    dismiss: () => {
      const newest = events.at(-1)?.at;
      if (newest === undefined) return;
      writeDismissed(galaxyId, commanderId, newest);
      setDismissed(newest);
    },
  };
}
