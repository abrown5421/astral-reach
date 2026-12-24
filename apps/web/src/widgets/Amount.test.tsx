import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Amount, Range } from './Amount';
import { GameDateDisplay } from './GameDateDisplay';

describe('Amount', () => {
  it('rounds consistently and shows its unit', () => {
    render(<Amount value={24.96} unit="kg" />);
    expect(screen.getByText('25 kg')).toBeDefined();
  });
});

describe('Range', () => {
  it('shows an exact value plainly', () => {
    render(<Range estimate={{ kind: 'exact', value: 4 }} unit="kg" />);
    expect(screen.getByText('4 kg')).toBeDefined();
  });

  it('shows a span, spoken in words', () => {
    render(
      <Range
        estimate={{ kind: 'range', min: 3, max: 5 }}
        unit={{ one: 'frigate', other: 'frigates' }}
      />,
    );
    const range = screen.getByText('3–5 frigates');
    expect(range.getAttribute('aria-label')).toBe('between 3 and 5 frigates');
  });

  it('collapses a span that rounds to one value', () => {
    render(<Range estimate={{ kind: 'range', min: 120.2, max: 119.8 }} unit="kg" />);
    expect(screen.getByText('120 kg')).toBeDefined();
  });

  it('shows a best guess and the unknown in words', () => {
    render(
      <>
        <Range estimate={{ kind: 'likely', guess: 'frigates' }} />
        <Range estimate={{ kind: 'unknown' }} />
      </>,
    );
    expect(screen.getByText('likely frigates')).toBeDefined();
    expect(screen.getByText('Unknown')).toBeDefined();
  });
});

describe('GameDateDisplay', () => {
  it('shows the game date', () => {
    render(<GameDateDisplay date={{ year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 }} />);
    expect(screen.getByText('Year 1, month 1, day 1, 00:00').tagName).toBe('TIME');
  });
});
