// Keeping the view fresh (AR-0058; 0002, 0036). There are no push updates or notifications: the
// game shows what happened when the player looks, so the HUD fetches a fresh view
// - every `viewRefreshInterval` while the tab is visible (nothing while it's hidden);
// - when the tab becomes visible or the window regains focus, unless it fetched moments ago;
// - shortly after a visible timer reaches zero (`refreshSoon`, through TimerDoneContext).
// Failed fetches back off: the wait doubles up to `viewRefreshMaxBackoff`, and a longer
// `Retry-After` from the server wins. Focus doesn't cut a backoff short.
import { tuning } from '@astral-reach/sim';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiError } from '../app/api-error';
import { asApiError } from '../auth/form-errors';

export interface RefreshSettings {
  /** Between fetches while all is well (real ms). */
  readonly interval: number;
  /** The longest wait while fetches fail (real ms). */
  readonly maxBackoff: number;
  /** After a timer reaches zero (real ms). */
  readonly timerDelay: number;
  /** Focus and visibility changes within this long of the last fetch don't fetch again (real ms). */
  readonly focusGap: number;
}

export const REFRESH_SETTINGS: RefreshSettings = {
  interval: tuning.engine.viewRefreshInterval.value,
  maxBackoff: tuning.engine.viewRefreshMaxBackoff.value,
  timerDelay: tuning.engine.timerEndRefreshDelay.value,
  focusGap: 5_000,
};

/** The wait before the next fetch, after `failures` failed fetches in a row. */
export function nextRefreshDelay(
  failures: number,
  retryAfterMs: number | undefined,
  settings: RefreshSettings,
): number {
  if (failures === 0) return settings.interval;
  const backoff = Math.min(settings.interval * 2 ** failures, settings.maxBackoff);
  return Math.max(backoff, retryAfterMs ?? 0);
}

export interface ViewRefresh {
  /** A fetch is in flight. */
  readonly refreshing: boolean;
  /** The last fetch failed with this; null once one succeeds. */
  readonly failing: ApiError | null;
  /** When the next attempt is due while failing (browser clock, epoch ms). */
  readonly retryAt: number | null;
  /** Fetch again shortly (a timer reached zero). */
  readonly refreshSoon: () => void;
}

interface Refetchable {
  unwrap(): Promise<unknown>;
}

export function useViewRefresh(
  refetch: () => Refetchable,
  settings: RefreshSettings = REFRESH_SETTINGS,
  clock: () => number = Date.now,
): ViewRefresh {
  const [status, setStatus] = useState<Omit<ViewRefresh, 'refreshSoon'>>({
    refreshing: false,
    failing: null,
    retryAt: null,
  });
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  });
  const soonRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let lastRun = clock();
    let notBefore = 0;
    let inFlight = false;
    let missed = false;
    const hidden = () => document.visibilityState === 'hidden';

    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(() => void run(), delay);
    }

    async function run() {
      if (inFlight) return;
      if (hidden()) {
        // Paused: fetch when the tab is visible again.
        missed = true;
        return;
      }
      inFlight = true;
      missed = false;
      lastRun = clock();
      clearTimeout(timer);
      setStatus((s) => ({ ...s, refreshing: true }));
      let failing: ApiError | null = null;
      try {
        await refetchRef.current().unwrap();
        failures = 0;
      } catch (error) {
        failures += 1;
        failing = asApiError(error);
      }
      inFlight = false;
      if (!alive) return;
      const delay = nextRefreshDelay(failures, failing?.retryAfterMs, settings);
      notBefore = failing === null ? 0 : clock() + delay;
      setStatus({ refreshing: false, failing, retryAt: failing === null ? null : notBefore });
      schedule(delay);
    }

    function onShown() {
      if (hidden() || clock() < notBefore) return;
      if (missed || clock() - lastRun >= settings.focusGap) void run();
    }

    soonRef.current = () => schedule(Math.max(settings.timerDelay, notBefore - clock()));
    schedule(settings.interval);
    document.addEventListener('visibilitychange', onShown);
    window.addEventListener('focus', onShown);
    return () => {
      alive = false;
      clearTimeout(timer);
      soonRef.current = () => undefined;
      document.removeEventListener('visibilitychange', onShown);
      window.removeEventListener('focus', onShown);
    };
  }, [settings, clock]);

  const refreshSoon = useCallback(() => soonRef.current(), []);
  return { ...status, refreshSoon };
}
