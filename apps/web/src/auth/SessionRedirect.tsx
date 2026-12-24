// Sends the player to sign-in when their session ends (a refresh failed while signed in), and
// remembers where they were so sign-in can bring them back (AR-0054).
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router';
import { selectSession } from './session';

export const SIGN_IN_PATH = '/sign-in';

export function SessionRedirect() {
  const { status, signedOutReason } = useSelector(selectSession);
  const navigate = useNavigate();
  const location = useLocation();
  const ended = status === 'signed-out' && signedOutReason === 'session-ended';
  useEffect(() => {
    if (!ended || location.pathname === SIGN_IN_PATH) return;
    void navigate(SIGN_IN_PATH, { replace: true, state: { from: location.pathname } });
  }, [ended, location.pathname, navigate]);
  return null;
}
