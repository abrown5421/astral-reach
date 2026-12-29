// The account menu (AR-0383, 0120): the one control at the right of the pre-game bar and the HUD's
// top bar. Signed out, a primary "Sign in" button. Signed in, the player's Insignia (its initials
// form until one is saved, AR-0386) opens a sidebar from the right: the Insignia and display name, links to My galaxies
// and Account, and Sign out. New account sections become links here, never bar links.
import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { NavLink, useNavigate } from 'react-router';
import { useSignOutMutation } from '../account/account-api';
import { useProfileQuery } from '../account/profile-api';
import { PATHS } from '../app/paths';
import { selectSession } from '../auth/session';
import { Insignia } from '../brand/Insignia';
import { playCue, updateSoundSettings, useSoundSettings } from '../sound';
import { Button, ButtonLink, Sidebar } from '../ui';
import styles from './AccountMenu.module.css';

export function AccountMenu() {
  const { status } = useSelector(selectSession);
  if (status === 'signed-in') return <SignedInMenu />;
  if (status === 'signed-out') {
    return (
      <ButtonLink to={PATHS.signIn} variant="primary" className={styles.signIn}>
        Sign in
      </ButtonLink>
    );
  }
  return null;
}

function SignedInMenu() {
  const [open, setOpen] = useState(false);
  const sidebarId = useId();
  const navigate = useNavigate();
  const profile = useProfileQuery(undefined);
  const [signOut, { isLoading }] = useSignOutMutation();
  const name = profile.data?.displayName ?? '';
  const insignia = profile.data?.insignia ?? null;
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label="Account menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? sidebarId : undefined}
        onClick={() => setOpen(true)}
      >
        <Insignia insignia={insignia} displayName={name} size={36} />
      </button>
      <Sidebar
        open={open}
        id={sidebarId}
        title="Account menu"
        onClose={close}
        footer={
          <Button
            variant="danger"
            className={styles.signOut}
            busy={isLoading}
            onClick={() =>
              void signOut(undefined).then(() => {
                close();
                return navigate(PATHS.signIn);
              })
            }
          >
            Sign out
          </Button>
        }
      >
        <div className={styles.who}>
          <Insignia insignia={insignia} displayName={name} size={64} />
          <p className={styles.name}>{name === '' ? '…' : name}</p>
        </div>
        <nav aria-label="Account">
          <ul className={styles.links}>
            <li>
              <NavLink to={PATHS.galaxies} className={linkClass} onClick={close}>
                My galaxies
              </NavLink>
            </li>
            <li>
              <NavLink to={PATHS.account} className={linkClass} onClick={close}>
                Account
              </NavLink>
            </li>
          </ul>
        </nav>
        <SoundToggle />
      </Sidebar>
    </>
  );
}

/** Mute or unmute sound from anywhere (AR-0396, 0122); the Account page has the full controls. */
function SoundToggle() {
  const { enabled } = useSoundSettings();
  return (
    <button
      type="button"
      className={styles.sound}
      aria-pressed={!enabled}
      onClick={() => {
        updateSoundSettings({ enabled: !enabled });
        // Heard only when unmuting, which confirms that sound is back.
        playCue('ui-toggle');
      }}
    >
      {enabled ? 'Sound on' : 'Sound off'}
      <span className="visually-hidden">{enabled ? ', press to mute' : ', press to unmute'}</span>
    </button>
  );
}

function linkClass({ isActive }: { readonly isActive: boolean }) {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}
