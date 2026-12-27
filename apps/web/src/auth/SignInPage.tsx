// Sign-in (placeholder until AR-0054 builds the sign-up and sign-in screens): where the app sends a
// player who isn't signed in, or whose session ended.
import { useSelector } from 'react-redux';
import { Link } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { Notice } from '../ui';
import { selectSession } from './session';

export function SignInPage() {
  usePageTitle('Sign in');
  const { signedOutReason } = useSelector(selectSession);
  return (
    <>
      <h1>Sign in</h1>
      {signedOutReason === 'session-ended' && (
        <Notice tone="warning" title="Your session ended. Sign in again." />
      )}
      <p>
        New here? <Link to={PATHS.signUp}>Create an account</Link>
      </p>
    </>
  );
}

export function SignUpPage() {
  usePageTitle('Create an account');
  return (
    <>
      <h1>Create an account</h1>
      <p>
        Already have one? <Link to={PATHS.signIn}>Sign in</Link>
      </p>
    </>
  );
}
