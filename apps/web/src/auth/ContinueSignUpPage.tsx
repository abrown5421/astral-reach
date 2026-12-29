// Finishing a provider sign-up (AR-0031, 0053): a new Google identity has no account until it
// passes the same neutral age gate and Terms as every sign-up (AR-0027). The provider's name is
// offered as the display name. The waiting identity lives in an httpOnly cookie the API reads; if
// it's gone (expired, or finished already) the player starts again from sign-in.
import {
  DateOfBirthSchema,
  displayNameProblem,
  type PendingSignUpResponse,
  type SignInProvider,
} from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { playCue } from '../sound';
import { Button, Checkbox, LoadingState, Notice, TextField, useToast } from '../ui';
import { useCompleteSignUpMutation, usePendingSignUpQuery, useTermsQuery } from './auth-api';
import { dateOfBirth, DateOfBirthFields } from './DateOfBirthFields';
import { asApiError, formErrors, type FormErrors } from './form-errors';
import { markRefused, REFUSED_MESSAGE, refusedBefore } from './SignUpPage';
import styles from './AuthForm.module.css';

export const PROVIDER_LABEL: Readonly<Record<SignInProvider, string>> = {
  google: 'Google',
  discord: 'Discord',
};

export function ContinueSignUpPage() {
  usePageTitle('Finish creating your account');
  const pending = usePendingSignUpQuery(undefined);
  const [refused, setRefused] = useState(refusedBefore);
  const [expired, setExpired] = useState(false);

  if (refused) {
    return (
      <>
        <h1>Create an account</h1>
        <Notice tone="info" title={REFUSED_MESSAGE} />
      </>
    );
  }
  if (pending.isLoading) return <LoadingState />;
  if (expired || pending.data === undefined) {
    return (
      <>
        <h1>Start again</h1>
        <Notice tone="warning" title="This sign-up has expired or was already finished." />
        <p>
          <Link to={PATHS.signIn}>Back to sign in</Link>
        </p>
      </>
    );
  }
  return (
    <ContinueForm
      pending={pending.data}
      onRefused={() => {
        markRefused();
        setRefused(true);
      }}
      onExpired={() => setExpired(true)}
    />
  );
}

function ContinueForm({
  pending,
  onRefused,
  onExpired,
}: {
  readonly pending: PendingSignUpResponse;
  readonly onRefused: () => void;
  readonly onExpired: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const terms = useTermsQuery(undefined);
  const [complete, { isLoading }] = useCompleteSignUpMutation();
  const [displayName, setDisplayName] = useState(pending.displayName);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({ fields: {} });
  const provider = PROVIDER_LABEL[pending.provider];
  const nameProblem = displayName === '' ? undefined : displayNameProblem(displayName);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const dob = dateOfBirth(year, month, day);
    const fields: Record<string, string> = {};
    const name = displayNameProblem(displayName);
    if (name !== undefined) fields['displayName'] = name;
    if (!DateOfBirthSchema.safeParse(dob).success)
      fields['dateOfBirth'] = dob === '' ? 'Enter your date of birth.' : 'Enter a real date.';
    if (!accepted) fields['acceptTerms'] = 'Accept the Terms of Service to continue.';
    if (terms.data === undefined)
      fields['acceptTerms'] = 'The Terms of Service could not be loaded.';
    setErrors({ fields });
    if (Object.keys(fields).length > 0 || terms.data === undefined) {
      playCue('ui-error');
      return;
    }
    const result = await complete({
      displayName,
      dateOfBirth: dob,
      termsVersion: terms.data.version,
    });
    if ('error' in result) {
      const error = asApiError(result.error);
      const reason = error.details?.['reason'];
      if (reason === 'AGE_GATE') return onRefused();
      if (reason === 'NO_PENDING_SIGN_UP') return onExpired();
      if (reason === 'TERMS_OUTDATED') {
        setAccepted(false);
        void terms.refetch();
      }
      setErrors(formErrors(result.error));
      return;
    }
    toast({ tone: 'success', title: 'Account created.' });
    void navigate(pending.returnTo, { replace: true });
  }

  if (terms.isLoading) return <LoadingState />;
  return (
    <>
      <p className={styles.kicker}>Enlistment</p>
      <h1>Finish creating your account</h1>
      <p>
        You signed in with {provider}
        {pending.email !== null ? ` as ${pending.email}` : ''}. A few details and you're in.
      </p>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {errors.form !== undefined && <Notice tone="danger" title={errors.form} />}
        <TextField
          label="Display name"
          hint="What other Commanders see. You can change it later."
          autoComplete="nickname"
          value={displayName}
          onChange={setDisplayName}
          error={errors.fields['displayName'] ?? nameProblem}
          required
        />
        <DateOfBirthFields
          day={day}
          month={month}
          year={year}
          onDay={setDay}
          onMonth={setMonth}
          onYear={setYear}
          error={errors.fields['dateOfBirth']}
        />
        <Checkbox
          label={`I accept the Terms of Service${terms.data ? ` (version ${terms.data.version})` : ''}.`}
          hint="The full text is published before launch."
          error={errors.fields['acceptTerms']}
          checked={accepted}
          onChange={setAccepted}
        />
        <Button type="submit" busy={isLoading} busyLabel="Creating your account…">
          Create account
        </Button>
      </form>
      <p className={styles.links}>
        Not you? <Link to={PATHS.signIn}>Back to sign in</Link>
      </p>
    </>
  );
}
