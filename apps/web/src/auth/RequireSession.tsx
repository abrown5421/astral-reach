// The signed-in area's guard (AR-0053): while the session is being restored it waits; a player
// who isn't signed in is sent to sign-in, which brings them back here afterward.
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router';
import { PATHS, type ReturnState } from '../app/paths';
import { LoadingState } from '../ui';
import { selectSession } from './session';

export function RequireSession() {
  const { status } = useSelector(selectSession);
  const location = useLocation();
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  if (status === 'signed-out') {
    const state: ReturnState = { from: `${location.pathname}${location.search}${location.hash}` };
    return <Navigate to={PATHS.signIn} replace state={state} />;
  }
  return <Outlet />;
}

/** The signed-out area: a signed-in player has no business on sign-in or sign-up. */
export function RequireSignedOut() {
  const { status } = useSelector(selectSession);
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  if (status === 'signed-in') return <Navigate to={PATHS.galaxies} replace />;
  return <Outlet />;
}

/** `/`: my galaxies when signed in, otherwise sign-in. */
export function HomeRedirect() {
  const { status } = useSelector(selectSession);
  if (status === 'unknown') return <LoadingState label="Signing in…" />;
  return <Navigate to={status === 'signed-in' ? PATHS.galaxies : PATHS.signIn} replace />;
}
