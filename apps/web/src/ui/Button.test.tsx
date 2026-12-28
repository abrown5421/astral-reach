import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('is a labeled button that Enter and Space press', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Launch probe</Button>);
    const button = screen.getByRole('button', { name: 'Launch probe' });
    expect(button.getAttribute('type')).toBe('button');
    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is skipped and inert when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Launch probe
      </Button>,
    );
    await user.tab();
    expect(document.activeElement).toBe(document.body);
    await user.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays focusable but ignores presses while busy, and says why', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button busy busyLabel="Launching…" onClick={onClick}>
        Launch probe
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Launching…' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('takes a variant', () => {
    render(<Button variant="danger">Abandon outpost</Button>);
    expect(screen.getByRole('button').className).toMatch(/danger/);
  });

  it('is standard steel by default, with gold only when asked for (0118)', () => {
    render(
      <>
        <Button>View colony</Button>
        <Button variant="exceptional">Commission starship</Button>
      </>,
    );
    const standard = screen.getByRole('button', { name: 'View colony' });
    const gold = screen.getByRole('button', { name: 'Commission starship' });
    expect(standard.className).not.toMatch(/exceptional|primary|secondary/);
    expect(gold.className).toMatch(/exceptional/);
  });
});
