// Accepting changed Terms (AR-0027, AR-0054): when the session says `mustAcceptTerms`, the
// signed-in area shows this instead of the page until the player accepts the current version.
import { useState, type FormEvent } from 'react';
import { usePageTitle } from '../app/page-title';
import { playCue } from '../sound';
import { Button, Checkbox, LoadingState, Notice } from '../ui';
import { useAcceptTermsMutation, useTermsQuery } from './auth-api';
import { formErrors } from './form-errors';
import styles from './AuthForm.module.css';

export function AcceptTermsPage() {
  usePageTitle('Terms of Service');
  const terms = useTermsQuery(undefined);
  const [accept, { isLoading }] = useAcceptTermsMutation();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | undefined>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!accepted || terms.data === undefined) {
      setError('Accept the Terms of Service to continue.');
      playCue('ui-error');
      return;
    }
    const result = await accept({ termsVersion: terms.data.version });
    if ('error' in result) {
      setError(formErrors(result.error).form ?? 'Try again.');
      setAccepted(false);
      void terms.refetch();
    }
  }

  if (terms.isLoading) return <LoadingState />;
  return (
    <main className={styles.page}>
      <h1>The Terms of Service have changed</h1>
      <p>Accept the current version to keep playing.</p>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {terms.error !== undefined && (
          <Notice tone="danger" title="The Terms of Service could not be loaded." />
        )}
        <Checkbox
          label={`I accept the Terms of Service${terms.data ? ` (version ${terms.data.version})` : ''}.`}
          hint="The full text is published before launch."
          error={error}
          checked={accepted}
          onChange={setAccepted}
        />
        <Button type="submit" busy={isLoading} busyLabel="Saving…">
          Continue
        </Button>
      </form>
    </main>
  );
}
