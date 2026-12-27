// The page the verification email links to (AR-0055): `/verify-email?token=…`. It works signed in
// or out, and verifies once when it opens.
import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { selectSession } from '../auth/session';
import { asApiError } from '../auth/form-errors';
import { LoadingState, Notice } from '../ui';
import { useVerifyEmailMutation } from './account-api';

export function VerifyEmailPage() {
  usePageTitle('Verify your email');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { status } = useSelector(selectSession);
  const [verify, result] = useVerifyEmailMutation();
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || token === '') return;
    sent.current = true;
    void verify(token);
  }, [token, verify]);

  const next =
    status === 'signed-in' ? (
      <Link to={PATHS.galaxies}>Go to my galaxies</Link>
    ) : (
      <Link to={PATHS.signIn}>Sign in</Link>
    );
  let body;
  if (token === '') {
    body = (
      <Notice tone="danger" title="This link is incomplete. Open the link from the email again." />
    );
  } else if (result.isSuccess) {
    body = <Notice tone="success" title="Your email address is verified." />;
  } else if (result.isError) {
    const error = asApiError(result.error);
    const reason = error.details?.['reason'];
    const title =
      reason === 'TOKEN_EXPIRED'
        ? 'This link has expired. Send a new one from your account page.'
        : reason === 'TOKEN_INVALID'
          ? 'This link is no longer valid. Send a new one from your account page.'
          : error.message;
    body = <Notice tone="danger" title={title} />;
  } else {
    body = <LoadingState label="Verifying…" />;
  }
  return (
    <>
      <h1>Verify your email</h1>
      {body}
      <p>{next}</p>
    </>
  );
}
