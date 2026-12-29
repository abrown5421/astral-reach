// Password reset (AR-0055): `/reset-password` asks for the email; the emailed link opens
// `/reset-password?token=…` to set a new password. Asking never says whether the email has an
// account. A reset signs out everywhere, so the player signs in again afterward.
import { EmailAddressSchema, passwordProblem, PASSWORD_MIN } from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError, formErrors, type FormErrors } from '../auth/form-errors';
import { playCue } from '../sound';
import { Button, Notice, TextField } from '../ui';
import { useRequestResetMutation, useResetPasswordMutation } from './account-api';
import styles from '../auth/AuthForm.module.css';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  return token === null ? <RequestReset /> : <SetNewPassword token={token} />;
}

function RequestReset() {
  usePageTitle('Reset your password');
  const [request, { isLoading }] = useRequestResetMutation();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FormErrors>({ fields: {} });
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!EmailAddressSchema.safeParse(email).success) {
      setErrors({ fields: { email: 'Enter a valid email address.' } });
      playCue('ui-error');
      return;
    }
    const result = await request(email.trim());
    if ('error' in result) setErrors(formErrors(result.error));
    else setSentTo(email.trim());
  }

  if (sentTo !== null) {
    return (
      <>
        <h1>Check your email</h1>
        <p>
          If an account uses {sentTo}, we sent it a link to set a new password. The link works once.
        </p>
        <p>
          <Link to={PATHS.signIn}>Back to sign in</Link>
        </p>
      </>
    );
  }
  return (
    <>
      <h1>Reset your password</h1>
      <p>Enter your account&apos;s email and we&apos;ll send a link to set a new password.</p>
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
        <Button type="submit" busy={isLoading} busyLabel="Sending…">
          Send the link
        </Button>
      </form>
      <p className={styles.links}>
        <Link to={PATHS.signIn}>Back to sign in</Link>
      </p>
    </>
  );
}

function SetNewPassword({ token }: { readonly token: string }) {
  usePageTitle('Set a new password');
  const [reset, { isLoading }] = useResetPasswordMutation();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({ fields: {} });
  const [done, setDone] = useState(false);
  const [linkProblem, setLinkProblem] = useState<string | null>(null);
  const live = password === '' ? undefined : passwordProblem(password);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(password);
    if (problem !== undefined) {
      setErrors({ fields: { password: problem } });
      playCue('ui-error');
      return;
    }
    const result = await reset({ token, password });
    if ('error' in result) {
      const error = asApiError(result.error);
      const reason = error.details?.['reason'];
      if (reason === 'TOKEN_EXPIRED' || reason === 'TOKEN_INVALID') {
        setLinkProblem(
          reason === 'TOKEN_EXPIRED' ? 'This link has expired.' : 'This link is no longer valid.',
        );
      } else {
        setErrors(formErrors(result.error));
      }
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <>
        <h1>Password changed</h1>
        <Notice tone="success" title="Your new password is set. You were signed out everywhere." />
        <p>
          <Link to={PATHS.signIn}>Sign in with your new password</Link>
        </p>
      </>
    );
  }
  if (linkProblem !== null) {
    return (
      <>
        <h1>Set a new password</h1>
        <Notice tone="danger" title={linkProblem} />
        <p>
          <Link to={PATHS.resetPassword}>Send a new link</Link>
        </p>
      </>
    );
  }
  return (
    <>
      <h1>Set a new password</h1>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {errors.form !== undefined && <Notice tone="danger" title={errors.form} />}
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters. Not a common password, and not built from your email or display name.`}
          value={password}
          onChange={setPassword}
          error={errors.fields['password'] ?? live}
          required
        />
        <Button type="submit" busy={isLoading} busyLabel="Saving…">
          Set the password
        </Button>
      </form>
    </>
  );
}
