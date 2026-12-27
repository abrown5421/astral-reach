import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryAfterMs } from '../app/api-error';
import { Timer, TimerDoneContext } from '../widgets';
import { nextRefreshDelay, useViewRefresh, type RefreshSettings } from './view-refresh';

const SETTINGS: RefreshSettings = {
  interval: 1_000,
  maxBackoff: 8_000,
  timerDelay: 200,
  focusGap: 500,
};

let visibility: DocumentVisibilityState = 'visible';
function setVisibility(value: DocumentVisibilityState) {
  visibility = value;
  document.dispatchEvent(new Event('visibilitychange'));
}

function refetcher(results: (() => Promise<unknown>)[] = []) {
  const calls = vi.fn(() => ({ unwrap: results.shift() ?? (() => Promise.resolve({})) }));
  return calls;
}

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('nextRefreshDelay', () => {
  it('waits the interval while all is well, doubles on failures up to the cap, and honors Retry-After', () => {
    expect(nextRefreshDelay(0, undefined, SETTINGS)).toBe(1_000);
    expect(nextRefreshDelay(1, undefined, SETTINGS)).toBe(2_000);
    expect(nextRefreshDelay(2, undefined, SETTINGS)).toBe(4_000);
    expect(nextRefreshDelay(9, undefined, SETTINGS)).toBe(8_000);
    expect(nextRefreshDelay(1, 30_000, SETTINGS)).toBe(30_000);
    expect(nextRefreshDelay(3, 100, SETTINGS)).toBe(8_000);
  });

  it('reads Retry-After as seconds or an HTTP date', () => {
    expect(retryAfterMs('120')).toBe(120_000);
    expect(retryAfterMs(new Date(10_000).toUTCString(), 4_000)).toBe(6_000);
    expect(retryAfterMs(new Date(1_000).toUTCString(), 4_000)).toBe(0);
    expect(retryAfterMs('soon')).toBeUndefined();
    expect(retryAfterMs(null)).toBeUndefined();
  });
});

describe('useViewRefresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('fetches on the interval while visible and pauses while hidden', async () => {
    const refetch = refetcher();
    renderHook(() => useViewRefresh(refetch, SETTINGS));
    await tick(1_000);
    expect(refetch).toHaveBeenCalledTimes(1);
    setVisibility('hidden');
    await tick(5_000);
    expect(refetch).toHaveBeenCalledTimes(1);
    setVisibility('visible');
    await tick(0);
    expect(refetch).toHaveBeenCalledTimes(2);
    await tick(1_000);
    expect(refetch).toHaveBeenCalledTimes(3);
  });

  it('fetches when the window regains focus, but not moments after a fetch', async () => {
    const refetch = refetcher();
    renderHook(() => useViewRefresh(refetch, SETTINGS));
    await tick(100);
    window.dispatchEvent(new Event('focus'));
    await tick(0);
    expect(refetch).toHaveBeenCalledTimes(0);
    await tick(500);
    window.dispatchEvent(new Event('focus'));
    await tick(0);
    expect(refetch).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('focus'));
    await tick(0);
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('backs off on errors, honors Retry-After, and recovers', async () => {
    const fail = (retry?: number) => () =>
      Promise.reject({ status: 503, code: 'UNAVAILABLE', message: 'down', retryAfterMs: retry });
    const refetch = refetcher([fail(), fail(), fail(20_000)]);
    const { result } = renderHook(() => useViewRefresh(refetch, SETTINGS));
    await tick(1_000);
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(result.current.failing?.code).toBe('UNAVAILABLE');
    expect(result.current.retryAt).toBe(Date.now() + 2_000);
    window.dispatchEvent(new Event('focus'));
    await tick(1_999);
    expect(refetch).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(refetch).toHaveBeenCalledTimes(2);
    await tick(4_000);
    expect(refetch).toHaveBeenCalledTimes(3);
    await tick(19_999);
    expect(refetch).toHaveBeenCalledTimes(3);
    await tick(1);
    expect(refetch).toHaveBeenCalledTimes(4);
    expect(result.current.failing).toBeNull();
    expect(result.current.retryAt).toBeNull();
  });

  it('shows a fetch in flight', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const refetch = refetcher([() => new Promise((resolve) => (finish = resolve))]);
    const { result } = renderHook(() => useViewRefresh(refetch, SETTINGS));
    await tick(1_000);
    expect(result.current.refreshing).toBe(true);
    await act(async () => finish({}));
    expect(result.current.refreshing).toBe(false);
  });

  it('fetches shortly after a timer reaches zero', async () => {
    const refetch = refetcher();
    const slow = { ...SETTINGS, interval: 60_000 };
    const { result } = renderHook(() => useViewRefresh(refetch, slow));
    render(
      <TimerDoneContext.Provider value={result.current.refreshSoon}>
        <Timer label="Survey" endsAt={5_300} asOf={5_000} receivedAt={Date.now()} />
      </TimerDoneContext.Provider>,
    );
    await tick(1_000);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Survey: done');
    await tick(199);
    expect(refetch).toHaveBeenCalledTimes(0);
    await tick(1);
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
