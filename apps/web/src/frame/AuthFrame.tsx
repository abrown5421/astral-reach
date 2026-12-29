// The sign-in and sign-up frame (AR-0380, 0118): a split layout. At the left, the emblem, the ASTRAL
// REACH wordmark and the tagline over a starfield drawn in code; at the right, the form in a framed
// steel panel. Narrow windows stack the two. The page's own heading stays in the form, so the
// brand side is decoration plus the game's name.
import { Outlet } from 'react-router';
import { APP_NAME } from '../app/page-title';
import { Emblem } from '../brand/Emblem';
import { Starfield } from '../brand/Starfield';
import styles from './AuthFrame.module.css';

/** The tagline's words; the separators are drawn, not read aloud. */
export const TAGLINE = ['Explore', 'Expand', 'Endure'] as const;

export function AuthFrame() {
  return (
    <div className={styles.frame}>
      <div className={styles.hero}>
        <Starfield className={styles.stars} horizon animated />
        <div className={styles.brand}>
          <Emblem size={220} className={styles.emblem} />
          <p className={styles.wordmark}>{APP_NAME}</p>
          <p className={styles.tagline}>
            {TAGLINE.map((word, i) => (
              <span key={word}>
                {i > 0 && (
                  <span className={styles.separator} aria-hidden="true">
                    •
                  </span>
                )}
                {word}
                {i < TAGLINE.length - 1 && <span className="visually-hidden">,</span>}
              </span>
            ))}
          </p>
        </div>
      </div>
      <main className={styles.side}>
        <div className={styles.panel}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
