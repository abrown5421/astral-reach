// The frame around the signed-in screens outside a galaxy (AR-0053): the app name, links to "my
// galaxies" and the account, signing out, the unverified-email notice (AR-0055), and the page. The HUD (`/galaxy/:id`) has its own frame (AR-0056).
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useSignOutMutation } from '../account/account-api';
import { FrameVerifyEmailNotice } from '../account/VerifyEmailNotice';
import { APP_NAME } from '../app/page-title';
import { PATHS } from '../app/paths';
import { Button } from '../ui';
import styles from './Frame.module.css';

export function AppFrame() {
  const navigate = useNavigate();
  const [signOut, { isLoading }] = useSignOutMutation();
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <span className={styles.brand}>{APP_NAME}</span>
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
      </header>
      <main className={styles.main}>
        <FrameVerifyEmailNotice />
        <Outlet />
      </main>
    </div>
  );
}

/** The frame around sign-in and sign-up: the app name and one centered card. */
export function PublicFrame() {
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <span className={styles.brand}>{APP_NAME}</span>
      </header>
      <main className={`${styles.main} ${styles.narrow}`}>
        <Outlet />
      </main>
    </div>
  );
}

function navClass({ isActive }: { readonly isActive: boolean }) {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}
