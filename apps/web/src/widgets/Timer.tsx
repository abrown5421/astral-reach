// Timer (AR-0051): real time left on a timer and its game-time equivalent, ticking each second.
//
// The server's clock decides when timers end (0002), so the countdown runs on server time: the
// view's `asOf` (its computedAt) is server time at the moment the view arrived (`receivedAt`, the
// browser's clock then), and the browser's clock only measures how much has passed since. A wrong
// browser clock can't make a timer end early or late. At zero it calls `onDone` once, and tells
// the nearest `TimerDoneContext` (the HUD fetches a fresh view then, AR-0058).
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { formatGameSpan, formatRealRemaining, remainingAt } from './format';
import styles from './Timer.module.css';

/** Called once whenever a Timer inside it reaches zero. */
export const TimerDoneContext = createContext<(() => void) | null>(null);

export interface TimerProps {
  /** What the timer is for, spoken with it: "Survey of Tarsis II". */
  readonly label: string;
  /** Server time the timer ends (epoch ms). */
  readonly endsAt: number;
  /** Server time the view was computed for (the view's `computedAt`). */
  readonly asOf: number;
  /** The browser's clock when that view arrived. */
  readonly receivedAt: number;
  readonly onDone?: () => void;
  /** The browser's clock; tests pass a fixed one. */
  readonly clock?: () => number;
}

export function Timer({ label, endsAt, asOf, receivedAt, onDone, clock = Date.now }: TimerProps) {
  const serverNow = () => asOf + Math.max(0, clock() - receivedAt);
  const [now, setNow] = useState(serverNow);
  const remaining = remainingAt(endsAt, now);
  const doneFor = useRef<number | null>(null);
  const notify = useContext(TimerDoneContext);

  useEffect(() => {
    if (remaining.done) return;
    const id = setInterval(() => setNow(asOf + Math.max(0, clock() - receivedAt)), 1000);
    return () => clearInterval(id);
  }, [asOf, receivedAt, clock, remaining.done]);

  useEffect(() => {
    if (!remaining.done || doneFor.current === endsAt) return;
    doneFor.current = endsAt;
    onDone?.();
    notify?.();
  }, [remaining.done, endsAt, onDone, notify]);

  const real = remaining.done ? 'Done' : formatRealRemaining(remaining);
  const game = remaining.done
    ? 'Finished'
    : `About ${formatGameSpan(remaining.totalMs)} of game time`;
  return (
    <span
      role="timer"
      aria-label={`${label}: ${remaining.done ? 'done' : `${real} left`}`}
      className={[styles.timer, remaining.done ? styles.done : undefined].filter(Boolean).join(' ')}
    >
      <span className={styles.real} aria-hidden="true">
        {real}
      </span>
      <span className={styles.game}>{game}</span>
    </span>
  );
}
