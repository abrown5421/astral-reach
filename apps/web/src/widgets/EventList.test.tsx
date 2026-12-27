import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventList, type EventItem } from './EventList';

const date = (day: number) => ({ year: 1, month: 1, day, hour: 6, dayOfYear: day });

const EVENTS: readonly EventItem[] = [
  {
    id: 'e1',
    kind: 'survey-started',
    at: 1000,
    gameDate: date(1),
    text: 'Survey of Tarsis II started.',
  },
  {
    id: 'e2',
    kind: 'survey-finished',
    at: 3000,
    gameDate: date(3),
    text: 'Survey of Tarsis II finished.',
    tone: 'success',
  },
  { id: 'e3', kind: 'nt8-low', at: 2000, gameDate: date(2), text: 'NT-8 is low.', tone: 'warning' },
];

describe('EventList', () => {
  it('lists events newest first, each with its time and text', () => {
    render(<EventList label="Readouts" events={EVENTS} />);
    const items = within(screen.getByRole('list', { name: 'Readouts' })).getAllByRole('listitem');
    expect(items.map((item) => item.getAttribute('data-kind'))).toEqual([
      'survey-finished',
      'nt8-low',
      'survey-started',
    ]);
    expect(items[0]?.querySelector('time')?.textContent).toBe('Year 1, month 1, day 3, 06:00');
    expect(items[0]?.querySelector('time')?.getAttribute('dateTime')).toBe(
      new Date(3000).toISOString(),
    );
    expect(items[0]?.textContent).toContain('Survey of Tarsis II finished.');
  });

  it('says a tone in words, not only by icon color', () => {
    render(<EventList label="Readouts" events={EVENTS} />);
    expect(screen.getByText(/NT-8 is low/).textContent).toBe('Warning: NT-8 is low.');
  });

  it('shows an empty state', () => {
    render(<EventList label="Readouts" events={[]} empty="No readouts yet." />);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText('No readouts yet.')).toBeDefined();
  });
});
