// Forgets everything fetched for a session once it ends (AR-0055): signing out, signing out
// everywhere, a reset, deletion, or a failed refresh. It runs after the change has rendered, so the
// request that ended the session still gets its own answer.
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../app/api';
import { selectSession } from './session';

export function SessionCacheReset() {
  const { status } = useSelector(selectSession);
  const dispatch = useDispatch();
  const previous = useRef(status);
  useEffect(() => {
    if (previous.current === 'signed-in' && status === 'signed-out') {
      dispatch(api.util.resetApiState());
    }
    previous.current = status;
  }, [status, dispatch]);
  return null;
}
