// The small-screen notice (AR-0053, 0092): the game is built for desktop and laptop screens from
// about 1280 pixels wide. Narrower windows get a polite notice instead of the app, with a way to
// continue anyway that lasts for the browser tab.
import { useState, type ReactNode } from 'react';
import { useMediaQuery } from '../app/media';
import { Button } from '../ui';
import styles from './SmallScreenNotice.module.css';

export const MIN_SCREEN_WIDTH = 1280;
export const SMALL_SCREEN_QUERY = `(max-width: ${MIN_SCREEN_WIDTH - 1}px)`;
const CONTINUE_KEY = 'astral-reach:small-screen-continue';

function continuedBefore(): boolean {
  try {
    return window.sessionStorage.getItem(CONTINUE_KEY) === 'yes';
  } catch {
    return false;
  }
}

export function SmallScreenGate({ children }: { readonly children: ReactNode }) {
  const small = useMediaQuery(SMALL_SCREEN_QUERY);
  const [continued, setContinued] = useState(continuedBefore);
  if (!small || continued) return children;
  const carryOn = () => {
    try {
      window.sessionStorage.setItem(CONTINUE_KEY, 'yes');
    } catch {
      // Storage refused: continue for this page only.
    }
    setContinued(true);
  };
  return (
    <main className={styles.notice} aria-labelledby="small-screen-title">
      <h1 id="small-screen-title">Built for larger screens</h1>
      <p>
        Astral Reach is made for desktop and laptop screens at least {MIN_SCREEN_WIDTH} pixels wide.
        On this screen some panels and maps won&apos;t fit.
      </p>
      <p>Phone and tablet support may come later.</p>
      <Button onClick={carryOn}>Continue anyway</Button>
    </main>
  );
}
