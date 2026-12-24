// Sign-in (placeholder until AR-0054 builds the sign-up and sign-in screens): where the app sends a
// player whose session ended.
import { useSelector } from 'react-redux';
import { Notice } from '../ui';
import { selectSession } from './session';

export function SignInPage() {
  const { signedOutReason } = useSelector(selectSession);
  return (
    <main>
      <h1>Sign in</h1>
      {signedOutReason === 'session-ended' && (
        <Notice tone="warning" title="Your session ended. Sign in again." />
      )}
    </main>
  );
}
