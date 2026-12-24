import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState, ErrorState, LoadingState } from './States';

describe('states', () => {
  it('announces loading politely', () => {
    render(<LoadingState label="Loading the view…" />);
    expect(screen.getByRole('status').textContent).toBe('Loading the view…');
  });

  it('shows an empty state with its title', () => {
    render(<EmptyState title="No probes">Build one at a shipyard.</EmptyState>);
    expect(screen.getByText('No probes')).toBeDefined();
  });

  it('alerts on an error with the request ID and a keyboard retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ErrorState
        message="The view didn't load."
        requestId="6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f"
        onRetry={onRetry}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Request ID: 6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f');
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
    await user.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
