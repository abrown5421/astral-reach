import type { GameEvent } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { mergeReportEvents, readDismissed, REPORT_LINES, reportLines } from './report';

const event = (kind: string, at: number, data: unknown = {}): GameEvent => ({
  kind,
  data,
  at,
  gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
  commanderId: 'commander-a',
});

describe('reportLines', () => {
  it('groups events by kind, oldest kind first, with the latest text and a count', () => {
    const { lines, more } = reportLines([
      event('dev-timer-fired', 1, { label: 'Survey' }),
      event('neglect-decay', 2),
      event('dev-timer-fired', 3, { label: 'Calibration' }),
    ]);
    expect(lines).toEqual([
      { kind: 'dev-timer-fired', text: 'Dev timer done: Calibration', tone: 'success', count: 2 },
      {
        kind: 'neglect-decay',
        text: 'An outer holding was lost to neglect.',
        tone: 'warning',
        count: 1,
      },
    ]);
    expect(more).toBe(0);
  });

  it(`shows at most ${REPORT_LINES} lines and counts the rest as more`, () => {
    const events = Array.from({ length: REPORT_LINES + 3 }, (_, i) => [
      event(`kind-${i}`, 2 * i),
      event(`kind-${i}`, 2 * i + 1),
    ]).flat();
    const { lines, more } = reportLines(events);
    expect(lines).toHaveLength(REPORT_LINES);
    expect(more).toBe(6);
  });
});

describe('readDismissed', () => {
  it('is 0 when nothing was dismissed', () => {
    expect(readDismissed('galaxy-none', 'commander-a')).toBe(0);
  });
});

describe('mergeReportEvents (AR-0116)', () => {
  it('keeps held events when a later view reports nothing', () => {
    const held = [event('dev-timer-done', 1), event('dev-timer-done', 2)];
    expect(mergeReportEvents(held, [])).toBe(held);
  });

  it('adds new events once, oldest first', () => {
    const held = [event('dev-timer-done', 1), event('dev-timer-done', 3)];
    const merged = mergeReportEvents(held, [event('dev-timer-done', 3), event('task-done', 2)]);
    expect(merged.map((e) => [e.kind, e.at])).toEqual([
      ['dev-timer-done', 1],
      ['task-done', 2],
      ['dev-timer-done', 3],
    ]);
    expect(mergeReportEvents(merged, [event('task-done', 2)])).toBe(merged);
  });
});
