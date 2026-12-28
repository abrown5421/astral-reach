// The frames around the screens outside a galaxy (AR-0053, AR-0379). The signed-in frame has the slim
// steel bar (0118): the emblem and ASTRAL REACH wordmark at the left, links to "my galaxies" and the
// account, and signing out at the right; then the unverified-email notice (AR-0055) and the page.
// The public frame (verify email, reset password) has the same bar without navigation. Sign-in and
// sign-up carry the emblem themselves (AR-0380). The HUD (`/galaxy/:id`) has its own frame (AR-0056).
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useSignOutMutation } from '../account/account-api';
import { FrameVerifyEmailNotice } from '../account/VerifyEmailNotice';
import { APP_NAME } from '../app/page-title';
import { PATHS } from '../app/paths';
import { Emblem } from '../brand/Emblem';
import { Button } from '../ui';
import styles from './Frame.module.css';

export function AppFrame() {
  const navigate = useNavigate();
  const [signOut, { isLoading }] = useSignOutMutation();
  return (
    <div className={styles.frame}>
      <Bar home={PATHS.galaxies}>
        <nav aria-label="Main">
          <ul className={styles.nav}>
            <li>
              <NavLink to={PATHS.galaxies} className={navClass}>
                My galaxies
              </NavLink>
            </li>
            <li>
              <NavLink to={PATHS.account} className={navClass}>
                Account
              </NavLink>
            </li>
          </ul>
        </nav>
        <Button
          className={styles.signOut}
          variant="ghost"
          busy={isLoading}
          onClick={() => void signOut(undefined).then(() => navigate(PATHS.signIn))}
        >
          Sign out
        </Button>
      </Bar>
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

/** The slim steel bar: the brand links home; whatever else goes at the right. */
function Bar({ home, children }: { readonly home: string; readonly children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <Link to={home} className={styles.brand}>
        <Emblem size={32} />
        <span className={styles.wordmark}>{APP_NAME}</span>
      </Link>
      {children}
    </header>
  );
}

function navClass({ isActive }: { readonly isActive: boolean }) {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}
