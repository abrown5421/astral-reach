// The account (AR-0055): the profile (display name, email and its verification), the Insignia
// builder (AR-0387), sign-in methods, signing out, and deleting the account. Linking Google or Discord arrives with AR-0031 to AR-0033.
import { displayNameProblem, type ProfileResponse } from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError, formErrors } from '../auth/form-errors';
import { playCue } from '../sound';
import { SoundPanel } from './SoundPanel';
import { Button, ConfirmDialog, LoadingState, Notice, Panel, TextField, useToast } from '../ui';
import {
  useDeleteAccountMutation,
  useRequestResetMutation,
  useSignOutEverywhereMutation,
  useSignOutMutation,
  useUpdateProfileMutation,
} from './account-api';
import { InsigniaBuilder } from './InsigniaBuilder';
import { useProfileQuery } from './profile-api';
import styles from './AccountPage.module.css';

export const DELETE_PHRASE = 'delete my account';

export function AccountPage() {
  usePageTitle('Account');
  const { data, error, isLoading, refetch } = useProfileQuery(undefined);
  if (isLoading) return <LoadingState />;
  if (error !== undefined || data === undefined) {
    return <ApiErrorState error={error} onRetry={() => void refetch()} />;
  }
  return (
    <div className={styles.page}>
      <h1>Account</h1>
      <ProfilePanel profile={data} />
      <InsigniaBuilder profile={data} />
      <SoundPanel />
      <SignInMethodsPanel profile={data} />
      <SessionsPanel />
      <DeletePanel />
    </div>
  );
}

function ProfilePanel({ profile }: { readonly profile: ProfileResponse }) {
  const toast = useToast();
  const [update, { isLoading }] = useUpdateProfileMutation();
  const [name, setName] = useState(profile.displayName ?? '');
  const [error, setError] = useState<string | undefined>();
  const changed = name !== (profile.displayName ?? '');
  const live = changed && name !== '' ? displayNameProblem(name) : undefined;

  async function save(event: FormEvent) {
    event.preventDefault();
    const problem = displayNameProblem(name);
    if (problem !== undefined) {
      setError(problem);
      playCue('ui-error');
      return;
    }
    const result = await update({ displayName: name });
    if ('error' in result) {
      const e = formErrors(result.error);
      setError(e.fields['displayName'] ?? e.form);
      return;
    }
    setError(undefined);
    toast({ tone: 'success', title: 'Display name saved.' });
  }

  return (
    <Panel title="Profile">
      <form className={styles.form} onSubmit={(e) => void save(e)} noValidate>
        <TextField
          label="Display name"
          hint="What other Commanders see. You can change it 5 times a day."
          autoComplete="nickname"
          value={name}
          onChange={setName}
          error={error ?? live}
        />
        <Button type="submit" busy={isLoading} disabled={!changed}>
          Save display name
        </Button>
      </form>
      <dl className={styles.facts}>
        <dt>Email</dt>
        <dd>
          {profile.email ?? 'None'}
          {profile.email !== null && (profile.emailVerified ? ' (verified)' : ' (not verified)')}
        </dd>
        <dt>Settings</dt>
        <dd>There are no account settings yet.</dd>
      </dl>
    </Panel>
  );
}

const METHOD_NAMES = {
  password: 'Email and password',
  google: 'Google',
  discord: 'Discord',
} as const;

function SignInMethodsPanel({ profile }: { readonly profile: ProfileResponse }) {
  const toast = useToast();
  const [requestReset, { isLoading }] = useRequestResetMutation();
  const hasPassword = profile.signInMethods.includes('password');

  async function changePassword() {
    if (profile.email === null) return;
    const result = await requestReset(profile.email);
    toast(
      'error' in result
        ? { tone: 'danger', title: asApiError(result.error).message }
        : {
            tone: 'success',
            title: `We sent a link to ${profile.email} to set a new password.`,
          },
    );
  }

  return (
    <Panel title="Sign-in methods">
      <ul className={styles.methods}>
        {profile.signInMethods.map((method) => (
          <li key={method}>{METHOD_NAMES[method]}</li>
        ))}
      </ul>
      {hasPassword && profile.email !== null && (
        <p className={styles.row}>
          <Button busy={isLoading} onClick={() => void changePassword()}>
            Change password
          </Button>
          <span className={styles.muted}>Sends a link to your email to set a new one.</span>
        </p>
      )}
      <p className={styles.muted}>
        Linking Google or Discord arrives in a later update. An account always keeps at least one
        way to sign in.
      </p>
    </Panel>
  );
}

function SessionsPanel() {
  const navigate = useNavigate();
  const [signOut, signOutState] = useSignOutMutation();
  const [signOutAll, allState] = useSignOutEverywhereMutation();
  const [confirming, setConfirming] = useState(false);

  return (
    <Panel title="Sessions">
      <p>Signing out everywhere ends every session, on every device, including this one.</p>
      <p className={styles.actions}>
        <Button
          busy={signOutState.isLoading}
          onClick={() => void signOut(undefined).then(() => navigate(PATHS.signIn))}
        >
          Sign out
        </Button>
        <Button onClick={() => setConfirming(true)}>Sign out everywhere…</Button>
      </p>
      <ConfirmDialog
        open={confirming}
        title="Sign out everywhere?"
        confirmLabel="Sign out everywhere"
        busy={allState.isLoading}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void signOutAll(undefined).then(() => navigate(PATHS.signIn))}
      >
        <p>Every device signed in to this account will have to sign in again.</p>
      </ConfirmDialog>
    </Panel>
  );
}

function DeletePanel() {
  const navigate = useNavigate();
  const [remove, { isLoading }] = useDeleteAccountMutation();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState('');
  const [error, setError] = useState<string | undefined>();
  const confirmed = phrase.trim().toLowerCase() === DELETE_PHRASE;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!confirmed || password === '') return;
    const result = await remove(password);
    if ('error' in result) {
      const e = asApiError(result.error);
      setError(e.code === 'WRONG_PASSWORD' ? 'That password is wrong.' : e.message);
      return;
    }
    void navigate(PATHS.signIn, { replace: true });
  }

  return (
    <Panel title="Delete account">
      <p>Deleting your account is final. Nothing can bring it back.</p>
      <ul>
        <li>Your email, display name, sign-in methods and settings are deleted.</li>
        <li>You are signed out everywhere.</li>
        <li>
          Your Commanders stay in their galaxies without anyone at the helm. They go dormant like
          any inactive Commander, and what they changed stays part of each galaxy&apos;s history.
        </li>
        <li>Your email address can be used for a new account.</li>
      </ul>
      {!open ? (
        <Button variant="danger" onClick={() => setOpen(true)}>
          Delete my account…
        </Button>
      ) : (
        <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          {error !== undefined && <Notice tone="danger" title={error} />}
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            hint="Your password again, to prove it's you."
            value={password}
            onChange={setPassword}
          />
          <TextField
            label={`Type "${DELETE_PHRASE}" to confirm`}
            value={phrase}
            onChange={setPhrase}
          />
          <p className={styles.actions}>
            <Button
              type="submit"
              variant="danger"
              busy={isLoading}
              busyLabel="Deleting…"
              disabled={!confirmed || password === ''}
            >
              Delete my account for good
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </p>
        </form>
      )}
    </Panel>
  );
}
