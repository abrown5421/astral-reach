// The frames around the screens outside a galaxy (AR-0053, AR-0379, AR-0383). Both have the slim
// steel bar (0118): the emblem and ASTRAL REACH wordmark at the left and the account menu at the
// right (0120): a Sign in button when signed out, the player's Insignia when signed in. The bar
// never holds a row of links. The signed-in frame then shows the unverified-email notice (AR-0055)
// and the page in one centered column (AR-0382); the public frame (verify email, reset password)
// shows one narrow card. Sign-in and sign-up carry the emblem themselves (AR-0380). The HUD
// (`/galaxy/:id`) has its own frame (AR-0056) with the same account menu.
import { Link, Outlet } from 'react-router';
import { FrameVerifyEmailNotice } from '../account/VerifyEmailNotice';
import { APP_NAME } from '../app/page-title';
import { PATHS } from '../app/paths';
import { Emblem } from '../brand/Emblem';
import { AccountMenu } from './AccountMenu';
import styles from './Frame.module.css';

export function AppFrame() {
  return (
    <div className={styles.frame}>
      <Bar home={PATHS.galaxies} />
      <main className={`${styles.main} ${styles.column}`}>
        <FrameVerifyEmailNotice />
        <Outlet />
      </main>
    </div>
  );
}

/** The frame around pages anyone can open (verify email, reset password): the bar and one card. */
export function PublicFrame() {
  return (
    <div className={styles.frame}>
      <Bar home={PATHS.home} />
      <main className={`${styles.main} ${styles.narrow}`}>
        <Outlet />
      </main>
    </div>
  );
}

/** The slim steel bar: the brand links home; the account menu is the only control. */
function Bar({ home }: { readonly home: string }) {
  return (
    <header className={styles.header}>
      <Link to={home} className={styles.brand}>
        <Emblem size={32} />
        <span className={styles.wordmark}>{APP_NAME}</span>
      </Link>
      <AccountMenu />
    </header>
  );
}
