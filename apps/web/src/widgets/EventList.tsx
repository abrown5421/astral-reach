// Readout and event list (AR-0051): typed events, newest first, each with its game date, an icon
// for its tone and its text. The text is written elsewhere (E06 templates); this only shows it.
import type { GameDate } from '@astral-reach/sim';
import { EmptyState, Icon, type Tone } from '../ui';
import styles from './EventList.module.css';
import { formatGameDate } from './format';

export interface EventItem {
  readonly id: string;
  /** The event kind (GameEvent `kind`), for styling and tests. */
  readonly kind: string;
  /** Real time it happened (epoch ms). */
  readonly at: number;
  readonly gameDate: GameDate;
  readonly text: string;
  readonly tone?: Tone;
}

const TONE_WORD: Record<Tone, string> = {
  info: 'Note',
  success: 'Done',
  warning: 'Warning',
  danger: 'Problem',
};

export function EventList({
  label,
  events,
  empty = 'Nothing has happened yet.',
}: {
  readonly label: string;
  readonly events: readonly EventItem[];
  readonly empty?: string;
}) {
  if (events.length === 0) return <EmptyState title={label}>{empty}</EmptyState>;
  const newestFirst = [...events].sort((a, b) => b.at - a.at);
  return (
    <ol className={styles.list} aria-label={label}>
      {newestFirst.map((event) => {
        const tone = event.tone ?? 'info';
        return (
          <li
            key={event.id}
            className={[styles.item, styles[tone]].join(' ')}
            data-kind={event.kind}
          >
            <span className={styles.icon}>
              <Icon name={tone} />
            </span>
            <time className={styles.time} dateTime={new Date(event.at).toISOString()}>
              {formatGameDate(event.gameDate)}
            </time>
            <span>
              {tone !== 'info' && <span className="visually-hidden">{TONE_WORD[tone]}: </span>}
              {event.text}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
