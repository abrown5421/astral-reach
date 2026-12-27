// How an event reads in the feed (AR-0056). Systems add their kinds here as they arrive; any other
// kind gets a plain fallback built from its name, so nothing is ever hidden.
import type { GameEvent } from '@astral-reach/sim';
import type { Tone } from '../ui';

export interface EventText {
  readonly text: string;
  readonly tone: Tone;
}

type Describe = (data: Record<string, unknown>) => EventText;

const str = (value: unknown) => (typeof value === 'string' ? value : '');

const KINDS: Readonly<Record<string, Describe>> = {
  'dev-note-added': (d) => ({ text: `Dev note added: ${str(d['text'])}`, tone: 'info' }),
  'dev-timer-scheduled': (d) => ({ text: `Dev timer set: ${str(d['label'])}`, tone: 'info' }),
  'dev-timer-fired': (d) => ({ text: `Dev timer done: ${str(d['label'])}`, tone: 'success' }),
  'commander-ownerless': () => ({ text: 'A Commander left their post.', tone: 'warning' }),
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
  return describe !== undefined ? describe(data) : { text: fallback(event.kind), tone: 'info' };
}
