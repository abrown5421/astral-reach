import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timer } from './Timer';

const AS_OF = 1_767_225_600_000; // server time the view was computed for
const HOUR = 3_600_000;

describe('Timer', () => {
  let browserNow: number;
  const clock = () => browserNow;

  beforeEach(() => {
    vi.useFakeTimers();
    // The browser's clock is three hours wrong; only time passing on it matters.
    browserNow = AS_OF - 3 * HOUR;
  });
  afterEach(() => vi.useRealTimers());

  function tick(ms: number) {
    act(() => {
      browserNow += ms;
      vi.advanceTimersByTime(ms);
    });
  }

  it('counts down in real time from the view’s as-of time, with the game-time equivalent', () => {
    render(
      <Timer
        label="Survey"
        endsAt={AS_OF + 90_000}
        asOf={AS_OF}
        receivedAt={browserNow}
        clock={clock}
      />,
    );
    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-label')).toBe('Survey: 1m 30s left');
    expect(timer.textContent).toContain('About 9 hours 7 minutes of game time');
    tick(30_000);
    expect(timer.getAttribute('aria-label')).toBe('Survey: 1m 00s left');
  });

  it('reaches zero, says done and calls onDone once', () => {
    const onDone = vi.fn();
    render(
      <Timer
        label="Survey"
        endsAt={AS_OF + 5_000}
        asOf={AS_OF}
        receivedAt={browserNow}
        onDone={onDone}
        clock={clock}
      />,
    );
    tick(4_000);
    expect(onDone).not.toHaveBeenCalled();
    tick(1_000);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Survey: done');
    expect(screen.getByRole('timer').textContent).toContain('Finished');
    tick(10_000);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('is already done when the view says the end has passed', () => {
    const onDone = vi.fn();
    render(
      <Timer
        label="Survey"
        endsAt={AS_OF - 1}
        asOf={AS_OF}
        receivedAt={browserNow}
        onDone={onDone}
        clock={clock}
      />,
    );
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Survey: done');
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('shows days for long timers', () => {
    render(
      <Timer
        label="Jump"
        endsAt={AS_OF + 2 * 24 * HOUR + HOUR}
        asOf={AS_OF}
        receivedAt={browserNow}
        clock={clock}
      />,
    );
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Jump: 2d 01h 00m left');
    expect(screen.getByRole('timer').textContent).toContain('About 2 years 15 days of game time');
  });
});
