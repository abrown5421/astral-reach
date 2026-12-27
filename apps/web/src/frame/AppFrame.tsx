// The frame around the signed-in screens outside a galaxy (AR-0053): the app name, links to "my
// galaxies" and the account, and the page. The HUD (`/galaxy/:id`) has its own frame (AR-0056).
import { NavLink, Outlet } from 'react-router';
import { APP_NAME } from '../app/page-title';
import { PATHS } from '../app/paths';
import styles from './Frame.module.css';

export function AppFrame() {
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
      </header>
      <main className={styles.main}>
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
