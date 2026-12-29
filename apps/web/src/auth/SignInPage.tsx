// Sign-in (AR-0054): email and password. Failures never say whether an account exists: the API
// answers one "Wrong email or password." for all of them (0109). After signing in the player goes
// back where they were (`returnPath`). Providers the API has set up get a button (AR-0031); a
// provider sign-in that fails comes back here with `?error=`, said in plain words.
import {
  EmailAddressSchema,
  SocialSignInErrorSchema,
  type SocialSignInError,
} from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS, returnPath } from '../app/paths';
import { playCue } from '../sound';
import { Button, Notice, TextField } from '../ui';
import { useSignInMutation } from './auth-api';
import { formErrors, type FormErrors } from './form-errors';
import { ProviderButtons } from './ProviderButtons';
import { selectSession } from './session';
import styles from './AuthForm.module.css';

/** What each provider sign-in failure says when it comes back here (`?error=`, AR-0031). */
export const PROVIDER_ERRORS: Readonly<
  Record<
    SocialSignInError,
    { readonly tone: 'info' | 'warning' | 'danger'; readonly title: string }
  >
> = {
  cancelled: { tone: 'info', title: 'Sign-in was cancelled.' },
  failed: { tone: 'danger', title: "That sign-in didn't work. Try again." },
  busy: {
    tone: 'warning',
    title: 'That sign-in service is busy right now. Wait a minute, then try again.',
  },
  'email-in-use': {
    tone: 'warning',
    title:
      'An account already uses that email address. Sign in to it with your email and password.',
  },
  'email-unverified': {
    tone: 'warning',
    title: 'Verify your email address with the provider first, then try again.',
  },
  'account-unavailable': { tone: 'danger', title: 'This account can no longer sign in.' },
  'not-configured': { tone: 'warning', title: "That sign-in method isn't available right now." },
};

export function SignInPage() {
  usePageTitle('Sign in');
  const { signedOutReason } = useSelector(selectSession);
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const providerError = SocialSignInErrorSchema.safeParse(params.get('error'));
  const [signIn, { isLoading }] = useSignInMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({ fields: {} });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const fields: Record<string, string> = {};
    if (!EmailAddressSchema.safeParse(email).success)
      fields['email'] = 'Enter a valid email address.';
    if (password === '') fields['password'] = 'Enter your password.';
    setErrors({ fields });
    if (Object.keys(fields).length > 0) {
      playCue('ui-error');
      return;
    }
    const result = await signIn({ email: email.trim(), password });
    if ('error' in result) {
      setErrors(formErrors(result.error));
      return;
    }
    void navigate(returnPath(location.state), { replace: true });
  }

  return (
    <>
      <p className={styles.kicker}>Commander authentication</p>
      <h1>Sign in</h1>
      {signedOutReason === 'session-ended' && (
        <Notice tone="warning" title="Your session ended. Sign in again." />
      )}
      {signedOutReason === 'signed-out' && <Notice tone="info" title="You signed out." />}
      {providerError.success && <Notice {...PROVIDER_ERRORS[providerError.data]} />}
      {signedOutReason === 'account-deleted' && (
        <Notice tone="info" title="Your account was deleted." />
      )}
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {errors.form !== undefined && <Notice tone="danger" title={errors.form} />}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={errors.fields['email']}
          required
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.fields['password']}
          required
        />
        <Button type="submit" busy={isLoading} busyLabel="Signing in…">
          Sign in
        </Button>
      </form>
      <ProviderButtons returnTo={returnPath(location.state)} />
      <p className={styles.links}>
        <Link to={PATHS.resetPassword}>Forgot your password?</Link>
      </p>
      <p className={styles.links}>
        New here? <Link to={PATHS.signUp}>Create an account</Link>
      </p>
    </>
  );
}
