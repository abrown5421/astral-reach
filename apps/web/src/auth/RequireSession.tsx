// The signed-in area's guard (AR-0053): while the session is being restored it waits; a player
// who isn't signed in is sent to sign-in, which brings them back here afterward. A player who must
// accept changed Terms sees that first.
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router';
import { PATHS, returnPath, type ReturnState } from '../app/paths';
import { LoadingState } from '../ui';
import { AcceptTermsPage } from './AcceptTermsPage';
import { selectSession } from './session';

export function RequireSession() {
  const { status, mustAcceptTerms } = useSelector(selectSession);
  const location = useLocation();
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  if (status === 'signed-out') {
    const state: ReturnState = { from: `${location.pathname}${location.search}${location.hash}` };
    return <Navigate to={PATHS.signIn} replace state={state} />;
  }
  if (mustAcceptTerms) return <AcceptTermsPage />;
  return <Outlet />;
}

/**
 * The signed-out area: a signed-in player has no business on sign-in or sign-up. Signing in here
 * lands where sign-in was asked to return to.
 */
export function RequireSignedOut() {
  const { status } = useSelector(selectSession);
  const location = useLocation();
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  if (status === 'signed-in') return <Navigate to={returnPath(location.state)} replace />;
  return <Outlet />;
}

/** `/`: my galaxies when signed in, otherwise sign-in. */
export function HomeRedirect() {
  const { status } = useSelector(selectSession);
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  return <Navigate to={status === 'signed-in' ? PATHS.galaxies : PATHS.signIn} replace />;
}
