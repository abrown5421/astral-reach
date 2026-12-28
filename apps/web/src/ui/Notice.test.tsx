import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Notice, TOAST_DURATION_MS, ToastProvider, useToast } from './Notice';

describe('Notice', () => {
  it('says its tone in words, not only color', () => {
    render(<Notice tone="warning" title="Low NT-8" />);
    expect(screen.getByRole('status').textContent).toContain('Warning: Low NT-8');
  });

  it('interrupts for danger', () => {
    render(<Notice tone="danger" title="Hull breach" />);
    expect(screen.getByRole('alert').textContent).toContain('Problem: Hull breach');
  });

  it('has a labeled dismiss button reachable from the keyboard', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Notice title="Survey done" onDismiss={onDismiss} />);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dismiss' }));
    await user.keyboard('{Enter}');
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('puts its action beside the text, not inside it (AR-0392)', () => {
    render(
      <Notice tone="warning" title="Verify your email." action={<Button>Send a new link</Button>}>
        <p>We sent a link.</p>
      </Notice>,
    );
    const notice = screen.getByRole('status');
    const button = screen.getByRole('button', { name: 'Send a new link' });
    expect(screen.getByText('We sent a link.').contains(button)).toBe(false);
    expect(button.parentElement?.parentElement).toBe(notice);
    expect(notice.lastElementChild?.contains(button)).toBe(true);
  });

  it('marks a title-only notice so it centers on one line (AR-0392)', () => {
    const { container, rerender } = render(<Notice title="Course plotted." />);
    const single = container.firstElementChild?.className ?? '';
    rerender(
      <Notice title="Course plotted.">
        <p>Arrives in 3 hours.</p>
      </Notice>,
    );
    expect(container.firstElementChild?.className).not.toBe(single);
    expect(single.split(' ').length).toBeGreaterThan(
      (container.firstElementChild?.className ?? '').split(' ').length,
    );
  });
});

function Shower({ tone }: { readonly tone: 'success' | 'danger' }) {
  const show = useToast();
  return (
    <Button
      onClick={() => show({ tone, title: tone === 'success' ? 'Course plotted' : 'Jump failed' })}
    >
      Show
    </Button>
  );
}

describe('Toast', () => {
  afterEach(() => vi.useRealTimers());

  it('appears in a labeled region and leaves after its time', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    render(
      <ToastProvider>
        <Shower tone="success" />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Show' }));
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.textContent).toContain('Done: Course plotted');
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS + 1));
    expect(region.textContent).not.toContain('Course plotted');
  });

  it('keeps a danger toast until it is dismissed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    render(
      <ToastProvider>
        <Shower tone="danger" />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Show' }));
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS * 3));
    expect(screen.getByRole('alert').textContent).toContain('Problem: Jump failed');
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('needs a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Shower tone="success" />)).toThrow(/ToastProvider/);
  });
});
