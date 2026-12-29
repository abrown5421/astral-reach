// The account (AR-0055): the profile (display name, email and its verification), the Insignia
// builder (AR-0387), sign-in methods (linking Google or Discord, removing a method, adding or
// changing the password; AR-0033), signing out, and deleting the account (with the password, or by
// signing in again with a linked provider; AR-0402).
import {
  displayNameProblem,
  LinkResultSchema,
  PASSWORD_MIN,
  passwordProblem,
  ReauthResultSchema,
  SignInProviderSchema,
  type LinkResult,
  type ReauthResult,
  type ProfileResponse,
  type SignInMethod,
  type SignInProvider,
} from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { useProvidersQuery } from '../auth/auth-api';
import { asApiError, formErrors } from '../auth/form-errors';
import { playCue } from '../sound';
import { SoundPanel } from './SoundPanel';
import { Button, ConfirmDialog, LoadingState, Notice, Panel, TextField, useToast } from '../ui';
import {
  useDeleteAccountMutation,
  useRequestResetMutation,
  useSetPasswordMutation,
  useSignOutEverywhereMutation,
  useStartLinkMutation,
  useStartReauthMutation,
  useUnlinkMethodMutation,
  useSignOutMutation,
  useUpdateProfileMutation,
} from './account-api';
import { InsigniaBuilder } from './InsigniaBuilder';
import { useProfileQuery } from './profile-api';
import styles from './AccountPage.module.css';

export const DELETE_PHRASE = 'delete my account';

/** Leaving the app for a provider's page; a seam, so tests can watch it. */
export const browser = { assign: (url: string) => window.location.assign(url) };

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
      <DeletePanel profile={data} />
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

type Tone = 'info' | 'success' | 'warning' | 'danger';

/** What the account page says when a provider sends the player back from linking. */
export function linkResultNotice(
  result: LinkResult,
  provider: SignInProvider,
): { readonly tone: Tone; readonly title: string } {
  const name = METHOD_NAMES[provider];
  switch (result) {
    case 'linked':
      return { tone: 'success', title: `${name} is linked. You can sign in with it now.` };
    case 'identity-taken':
      return {
        tone: 'warning',
        title: `That ${name} account is already linked to another Astral Reach account.`,
      };
    case 'already-linked':
      return {
        tone: 'warning',
        title: `This account already has a ${name} account linked. Remove it to link another.`,
      };
    case 'account-unavailable':
      return { tone: 'danger', title: 'This account can no longer sign in.' };
    case 'cancelled':
      return { tone: 'info', title: 'Linking was cancelled.' };
    case 'busy':
      return {
        tone: 'warning',
        title: `${name} is busy right now. Wait a minute, then try again.`,
      };
    case 'email-unverified':
      return {
        tone: 'warning',
        title: `Verify your email address with ${name} first, then try again.`,
      };
    case 'not-configured':
      return { tone: 'warning', title: `${name} sign-in isn't available right now.` };
    case 'failed':
      return { tone: 'danger', title: "Linking didn't work. Try again." };
  }
}

/** The `?link=` result in the address, if it's one the API sends. */
function useLinkResult() {
  const [params] = useSearchParams();
  const result = LinkResultSchema.safeParse(params.get('link'));
  const provider = SignInProviderSchema.safeParse(params.get('provider'));
  return result.success && provider.success ? linkResultNotice(result.data, provider.data) : null;
}

function SignInMethodsPanel({ profile }: { readonly profile: ProfileResponse }) {
  const toast = useToast();
  const linkNotice = useLinkResult();
  const providers = useProvidersQuery(undefined).data;
  const [startLink, linking] = useStartLinkMutation();
  const [unlink, unlinking] = useUnlinkMethodMutation();
  const [removing, setRemoving] = useState<SignInMethod | null>(null);
  const only = profile.signInMethods.length <= 1;
  const linkable = SignInProviderSchema.options.filter(
    (provider) => providers?.[provider] === true && !profile.signInMethods.includes(provider),
  );

  async function link(provider: SignInProvider) {
    const result = await startLink(provider);
    if ('error' in result) {
      toast({ tone: 'danger', title: asApiError(result.error).message });
      return;
    }
    browser.assign(result.data.url);
  }

  async function remove(method: SignInMethod) {
    const result = await unlink(method);
    setRemoving(null);
    toast(
      'error' in result
        ? { tone: 'danger', title: asApiError(result.error).message }
        : { tone: 'success', title: `${METHOD_NAMES[method]} removed.` },
    );
  }

  return (
    <Panel title="Sign-in methods">
      {linkNotice !== null && <Notice {...linkNotice} />}
      <ul className={styles.methodList}>
        {profile.signInMethods.map((method) => (
          <li key={method} className={styles.row}>
            <span>{METHOD_NAMES[method]}</span>
            <Button
              variant="ghost"
              disabled={only}
              aria-label={`Remove ${METHOD_NAMES[method]}`}
              onClick={() => setRemoving(method)}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <p className={styles.muted}>
        An account always keeps at least one way to sign in
        {only ? ': add another before removing this one.' : '.'}
      </p>
      {linkable.length > 0 && (
        <p className={styles.actions}>
          {linkable.map((provider) => (
            <Button
              key={provider}
              busy={linking.isLoading && linking.originalArgs === provider}
              onClick={() => void link(provider)}
            >
              Link {METHOD_NAMES[provider]}
            </Button>
          ))}
        </p>
      )}
      <PasswordForm profile={profile} />
      <ConfirmDialog
        open={removing !== null}
        title={removing === null ? '' : `Remove ${METHOD_NAMES[removing]}?`}
        confirmLabel="Remove"
        busy={unlinking.isLoading}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing !== null) void remove(removing);
        }}
      >
        <p>You won&apos;t be able to sign in this way until you add it again.</p>
      </ConfirmDialog>
    </Panel>
  );
}

/** Adds a password, or changes it with the current one (which signs out other devices). */
function PasswordForm({ profile }: { readonly profile: ProfileResponse }) {
  const toast = useToast();
  const [setPassword, { isLoading }] = useSetPasswordMutation();
  const [requestReset, resetState] = useRequestResetMutation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; form?: string }>({});
  const hasPassword = profile.signInMethods.includes('password');
  const context = { email: profile.email ?? undefined, displayName: profile.displayName };
  const live = next === '' ? undefined : passwordProblem(next, context);

  if (profile.email === null) {
    return (
      <p className={styles.muted}>A password needs an email on the account to sign in with.</p>
    );
  }
  const email = profile.email;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(next, context);
    if (problem !== undefined || (hasPassword && current === '')) {
      setErrors({
        ...(problem === undefined ? {} : { next: problem }),
        ...(hasPassword && current === '' ? { current: 'Enter your current password.' } : {}),
      });
      playCue('ui-error');
      return;
    }
    const result = await setPassword(
      hasPassword ? { currentPassword: current, newPassword: next } : { newPassword: next },
    );
    if ('error' in result) {
      const e = asApiError(result.error);
      if (e.details?.['reason'] === 'WRONG_PASSWORD') {
        setErrors({ current: 'That password is wrong.' });
        return;
      }
      const fields = formErrors(result.error);
      setErrors({
        ...(fields.fields['newPassword'] === undefined
          ? {}
          : { next: fields.fields['newPassword'] }),
        ...(fields.fields['newPassword'] === undefined ? { form: fields.form ?? e.message } : {}),
      });
      return;
    }
    setErrors({});
    setCurrent('');
    setNext('');
    toast({
      tone: 'success',
      title: hasPassword
        ? 'Password changed. Other devices were signed out.'
        : `Password added. You can sign in with ${email} and it now.`,
    });
  }

  async function sendReset() {
    const result = await requestReset(email);
    toast(
      'error' in result
        ? { tone: 'danger', title: asApiError(result.error).message }
        : { tone: 'success', title: `We sent a link to ${email} to set a new password.` },
    );
  }

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
      <h3 className={styles.subheading}>{hasPassword ? 'Change password' : 'Add a password'}</h3>
      {errors.form !== undefined && <Notice tone="danger" title={errors.form} />}
      {hasPassword && (
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={setCurrent}
          error={errors.current}
        />
      )}
      <TextField
        label={hasPassword ? 'New password' : 'Password'}
        type="password"
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN} characters. Not a common password, and not built from your email or display name.`}
        value={next}
        onChange={setNext}
        error={errors.next ?? live}
      />
      <p className={styles.actions}>
        <Button type="submit" busy={isLoading}>
          {hasPassword ? 'Change password' : 'Add password'}
        </Button>
        {hasPassword && (
          <Button variant="ghost" busy={resetState.isLoading} onClick={() => void sendReset()}>
            Forgot it? Email me a link
          </Button>
        )}
      </p>
      {hasPassword && <p className={styles.muted}>Changing it signs out every other device.</p>}
    </form>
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

/** What the delete panel says when a provider sends the player back from re-authenticating. */
export function reauthResultNotice(
  result: ReauthResult,
  provider: SignInProvider,
): { readonly tone: Tone; readonly title: string } {
  const name = METHOD_NAMES[provider];
  switch (result) {
    case 'confirmed':
      return {
        tone: 'success',
        title: `Confirmed with ${name}. Finish within 5 minutes, or confirm again.`,
      };
    case 'wrong-identity':
      return {
        tone: 'warning',
        title: `That wasn't the ${name} account linked to this one. Try again with that account.`,
      };
    case 'account-unavailable':
      return { tone: 'danger', title: 'This account can no longer sign in.' };
    case 'cancelled':
      return { tone: 'info', title: 'Confirming was cancelled.' };
    case 'busy':
      return {
        tone: 'warning',
        title: `${name} is busy right now. Wait a minute, then try again.`,
      };
    case 'email-unverified':
      return {
        tone: 'warning',
        title: `Verify your email address with ${name} first, then try again.`,
      };
    case 'not-configured':
      return { tone: 'warning', title: `${name} sign-in isn't available right now.` };
    case 'failed':
      return { tone: 'danger', title: "Confirming didn't work. Try again." };
  }
}

/** The `?reauth=` result in the address, if it's one the API sends. */
function useReauthResult() {
  const [params] = useSearchParams();
  const result = ReauthResultSchema.safeParse(params.get('reauth'));
  const provider = SignInProviderSchema.safeParse(params.get('provider'));
  return result.success && provider.success
    ? { result: result.data, provider: provider.data }
    : null;
}

function DeletePanel({ profile }: { readonly profile: ProfileResponse }) {
  const navigate = useNavigate();
  const toast = useToast();
  const reauth = useReauthResult();
  const providers = useProvidersQuery(undefined).data;
  const [remove, { isLoading }] = useDeleteAccountMutation();
  const [startReauth, starting] = useStartReauthMutation();
  // Coming back confirmed opens the form, ready to finish without a password, until the API says
  // the proof is gone (expired, or never there), when the form asks again.
  const [stale, setStale] = useState(false);
  const confirmedBy = !stale && reauth?.result === 'confirmed' ? reauth.provider : null;
  const notice =
    reauth === null || (stale && reauth.result === 'confirmed')
      ? null
      : reauthResultNotice(reauth.result, reauth.provider);
  const [open, setOpen] = useState(reauth !== null);
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState('');
  const [error, setError] = useState<string | undefined>();
  const hasPassword = profile.signInMethods.includes('password');
  const confirmable = SignInProviderSchema.options.filter(
    (provider) => providers?.[provider] === true && profile.signInMethods.includes(provider),
  );
  const typed = phrase.trim().toLowerCase() === DELETE_PHRASE;
  const proven = confirmedBy !== null || password !== '';

  async function confirmWith(provider: SignInProvider) {
    const result = await startReauth(provider);
    if ('error' in result) {
      toast({ tone: 'danger', title: asApiError(result.error).message });
      return;
    }
    browser.assign(result.data.url);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!typed || !proven) return;
    const result = await remove(password === '' ? undefined : password);
    if ('error' in result) {
      const e = asApiError(result.error);
      const reason = e.details?.['reason'];
      if (reason === 'REAUTH_REQUIRED') setStale(true);
      setError(
        reason === 'WRONG_PASSWORD'
          ? 'That password is wrong.'
          : reason === 'REAUTH_REQUIRED'
            ? 'The confirmation has expired. Confirm again.'
            : e.message,
      );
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
          {notice !== null && <Notice {...notice} />}
          {error !== undefined && <Notice tone="danger" title={error} />}
          {confirmedBy === null && hasPassword && (
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              hint="Your password again, to prove it's you."
              value={password}
              onChange={setPassword}
            />
          )}
          {confirmedBy === null && confirmable.length > 0 && (
            <div className={styles.actions}>
              <span className={styles.muted}>
                {hasPassword
                  ? 'Or prove it’s you by signing in again:'
                  : 'Prove it’s you by signing in again:'}
              </span>
              {confirmable.map((provider) => (
                <Button
                  key={provider}
                  busy={starting.isLoading && starting.originalArgs === provider}
                  onClick={() => void confirmWith(provider)}
                >
                  Confirm with {METHOD_NAMES[provider]}
                </Button>
              ))}
            </div>
          )}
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
              disabled={!typed || !proven}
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
