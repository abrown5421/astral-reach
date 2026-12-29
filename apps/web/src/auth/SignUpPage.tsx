// Sign-up (AR-0054, 0053): email, password, display name, a neutral date-of-birth step and the
// Terms. The password rules and the display name filter are the API's own (shared through the
// sim) and are checked as the player types. The age step never hints at the required age; a
// refusal is one neutral message, and this browser isn't offered the form again. The answer is the
// same whether or not the email had an account (0109): the app then signs in with the same email
// and password, and if that fails it only says to check the inbox.
import {
  DateOfBirthSchema,
  displayNameProblem,
  EmailAddressSchema,
  passwordProblem,
  PASSWORD_MIN,
} from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { playCue } from '../sound';
import { Button, Checkbox, Icon, LoadingState, Notice, Select, TextField, useToast } from '../ui';
import { useSignInMutation, useSignUpMutation, useTermsQuery } from './auth-api';
import { asApiError, formErrors, type FormErrors } from './form-errors';
import styles from './AuthForm.module.css';

/** Marks this browser after an age refusal (the API also keeps its own httpOnly marker). */
export const SIGN_UP_REFUSED_KEY = 'astral-reach:sign-up-refused';
export const REFUSED_MESSAGE = "We can't create an account for you.";

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function refusedBefore(): boolean {
  try {
    return window.localStorage.getItem(SIGN_UP_REFUSED_KEY) === 'yes';
  } catch {
    return false;
  }
}

function markRefused() {
  try {
    window.localStorage.setItem(SIGN_UP_REFUSED_KEY, 'yes');
  } catch {
    // The API's own marker still refuses this browser.
  }
}

/** `YYYY-MM-DD` from the three fields, or '' while any is empty. */
export function dateOfBirth(year: string, month: string, day: string): string {
  if (year.trim() === '' || month === '' || day.trim() === '') return '';
  return `${year.trim().padStart(4, '0')}-${month.padStart(2, '0')}-${day.trim().padStart(2, '0')}`;
}

export function SignUpPage() {
  usePageTitle('Create an account');
  const navigate = useNavigate();
  const toast = useToast();
  const terms = useTermsQuery(undefined);
  const [signUp, signUpState] = useSignUpMutation();
  const [signIn, signInState] = useSignInMutation();
  const [refused, setRefused] = useState(refusedBefore);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  // Signed up, but the sign-in after it failed for another reason (a rate limit, the network).
  const [signInLater, setSignInLater] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({ fields: {} });

  if (refused) {
    return (
      <>
        <h1>Create an account</h1>
        <Notice tone="info" title={REFUSED_MESSAGE} />
      </>
    );
  }
  if (checkEmail !== null) {
    return (
      <>
        <h1>Check your email</h1>
        <p>
          We sent a message to {checkEmail}. Follow it to continue, or{' '}
          <Link to={PATHS.signIn}>sign in</Link>.
        </p>
      </>
    );
  }

  if (signInLater !== null) {
    return (
      <>
        <h1>Sign in to continue</h1>
        <Notice tone="warning" title={signInLater} />
        <p>
          <Link to={PATHS.signIn}>Sign in</Link> with the email and password you just chose.
        </p>
      </>
    );
  }

  // Checked as typed, once the player has typed something.
  const nameProblem = displayName === '' ? undefined : displayNameProblem(displayName);
  const pwProblem = password === '' ? undefined : passwordProblem(password, { email, displayName });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const dob = dateOfBirth(year, month, day);
    const fields: Record<string, string> = {};
    if (!EmailAddressSchema.safeParse(email).success)
      fields['email'] = 'Enter a valid email address.';
    const name = displayNameProblem(displayName);
    if (name !== undefined) fields['displayName'] = name;
    const pw = passwordProblem(password, { email, displayName });
    if (pw !== undefined) fields['password'] = pw;
    const date = DateOfBirthSchema.safeParse(dob);
    if (!date.success)
      fields['dateOfBirth'] = dob === '' ? 'Enter your date of birth.' : 'Enter a real date.';
    if (!accepted) fields['acceptTerms'] = 'Accept the Terms of Service to continue.';
    if (terms.data === undefined)
      fields['acceptTerms'] = 'The Terms of Service could not be loaded.';
    setErrors({ fields });
    if (Object.keys(fields).length > 0 || terms.data === undefined) {
      playCue('ui-error');
      return;
    }

    const result = await signUp({
      email: email.trim(),
      password,
      displayName,
      dateOfBirth: dob,
      termsVersion: terms.data.version,
    });
    if ('error' in result) {
      const error = asApiError(result.error);
      if (error.details?.['reason'] === 'AGE_GATE') {
        markRefused();
        setRefused(true);
        return;
      }
      if (error.code === 'CONFLICT') {
        setAccepted(false);
        void terms.refetch();
      }
      setErrors(formErrors(result.error));
      return;
    }
    const session = await signIn({ email: email.trim(), password });
    if ('error' in session) {
      if (asApiError(session.error).status === 401) {
        // The email already had an account: the API emailed its owner. Say nothing more.
        setCheckEmail(email.trim());
      } else {
        setSignInLater(formErrors(session.error).form ?? 'Signing in failed.');
      }
      return;
    }
    toast({ tone: 'success', title: 'Account created. Check your email to verify it.' });
    void navigate(PATHS.galaxies, { replace: true });
  }

  if (terms.isLoading) return <LoadingState />;
  const busy = signUpState.isLoading || signInState.isLoading;

  return (
    <>
      <p className={styles.kicker}>Enlistment</p>
      <h1>Create an account</h1>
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
          label="Display name"
          hint="What other Commanders see. You can change it later."
          autoComplete="nickname"
          value={displayName}
          onChange={setDisplayName}
          error={errors.fields['displayName'] ?? nameProblem}
          required
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters. Not a common password, and not built from your email or display name.`}
          value={password}
          onChange={setPassword}
          error={errors.fields['password'] ?? pwProblem}
          required
        />
        <fieldset
          className={styles.dob}
          aria-describedby={errors.fields['dateOfBirth'] !== undefined ? 'dob-error' : undefined}
        >
          <legend>Date of birth</legend>
          <TextField label="Day" value={day} onChange={setDay} autoComplete="bday-day" />
          <Select
            label="Month"
            value={month}
            onChange={setMonth}
            options={[
              { value: '', label: 'Choose…' },
              ...MONTHS.map((m, i) => ({ value: String(i + 1), label: m })),
            ]}
          />
          <TextField label="Year" value={year} onChange={setYear} autoComplete="bday-year" />
        </fieldset>
        {errors.fields['dateOfBirth'] !== undefined && (
          <p id="dob-error" className={styles.error}>
            <Icon name="danger" />
            {errors.fields['dateOfBirth']}
          </p>
        )}
        <Checkbox
          label={`I accept the Terms of Service${terms.data ? ` (version ${terms.data.version})` : ''}.`}
          hint="The full text is published before launch."
          error={errors.fields['acceptTerms']}
          checked={accepted}
          onChange={setAccepted}
        />
        <Button type="submit" busy={busy} busyLabel="Creating your account…">
          Create account
        </Button>
      </form>
      <p className={styles.links}>
        Already have an account? <Link to={PATHS.signIn}>Sign in</Link>
      </p>
    </>
  );
}
