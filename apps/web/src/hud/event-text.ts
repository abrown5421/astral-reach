// How an event reads in the feed (AR-0056) and how it sounds (AR-0398). Systems add their kinds here
// as they arrive, and each kind must name its cue: choose it from 0122's cue table (the "Plays when"
// column), or `null` for a silent kind. The type makes `cue` required, so a kind can't skip the
// choice. Any other kind gets a plain fallback built from its name, silent, so nothing is hidden.
import type { GameEvent } from '@astral-reach/sim';
import type { CueId } from '../sound';
import type { Tone } from '../ui';

export interface EventText {
  readonly text: string;
  readonly tone: Tone;
  /** The cue the event plays when the client first learns of it; null for silent. */
  readonly cue: CueId | null;
}

export type DescribeEvent = (data: Record<string, unknown>) => EventText;

const str = (value: unknown) => (typeof value === 'string' ? value : '');

const KINDS: Readonly<Record<string, DescribeEvent>> = {
  'dev-note-added': (d) => ({
    text: `Dev note added: ${str(d['text'])}`,
    tone: 'info',
    cue: null,
  }),
  'dev-timer-scheduled': (d) => ({
    text: `Dev timer set: ${str(d['label'])}`,
    tone: 'info',
    cue: null,
  }),
  'dev-timer-fired': (d) => ({
    text: `Dev timer done: ${str(d['label'])}`,
    tone: 'success',
    cue: 'notify-timer-complete',
  }),
  'commander-ownerless': () => ({
    text: 'A Commander left their post.',
    tone: 'warning',
    cue: 'notify-warning',
  }),
  // Neglect decay (AR-0097): an outer holding was lost while the Commander was away.
  'neglect-decay': () => ({
    text: 'An outer holding was lost to neglect.',
    tone: 'warning',
    cue: 'notify-warning',
  }),
};

/** `dev-note-added` → "Dev note added". */
function fallback(kind: string): string {
  const words = kind.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function eventText(event: GameEvent): EventText {
  const describe = KINDS[event.kind];
  const data =
    typeof event.data === 'object' && event.data !== null
      ? (event.data as Record<string, unknown>)
      : {};
  return describe !== undefined
    ? describe(data)
    : { text: fallback(event.kind), tone: 'info', cue: null };
}

/** The cues of events that arrived together; the player plays only the highest-priority one. */
export function eventCues(events: readonly GameEvent[]): (CueId | null)[] {
  return events.map((event) => eventText(event).cue);
}
