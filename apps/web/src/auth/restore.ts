// The silent refresh on load (AR-0052): the access token lives only in memory, so a reload loses
// it. If the refresh cookie is still good, this gets a new token before the first screen needs it;
// if not, the player is simply signed out.
import { refreshSession } from '../app/base-query';
import type { AppStore } from '../app/store';

export function restoreSession(store: AppStore): Promise<boolean> {
  const controller = new AbortController();
  return refreshSession(
    {
      dispatch: store.dispatch,
      getState: store.getState,
      signal: controller.signal,
      abort: () => controller.abort(),
      extra: undefined,
      endpoint: 'restoreSession',
      type: 'mutation',
    },
    'none',
  );
}
