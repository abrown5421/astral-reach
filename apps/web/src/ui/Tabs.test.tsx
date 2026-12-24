import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Tabs } from './Tabs';

function Controlled() {
  const [selected, setSelected] = useState('systems');
  return (
    <Tabs
      label="Survey views"
      selected={selected}
      onSelect={setSelected}
      tabs={[
        { id: 'systems', label: 'Systems', content: 'System list' },
        { id: 'bodies', label: 'Bodies', content: 'Body list' },
        { id: 'ore', label: 'Ore', content: 'Ore list' },
      ]}
    />
  );
}

describe('Tabs', () => {
  it('is a labeled tab list with one tab stop', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    expect(screen.getByRole('tablist', { name: 'Survey views' })).toBeDefined();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    await user.tab();
    expect(document.activeElement).toBe(tabs[0]);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('tabpanel', { name: 'Systems' }));
  });

  it('moves and selects with the arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Bodies' }));
    expect(screen.getByRole('tabpanel').textContent).toBe('Body list');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Ore', selected: true })).toBeDefined();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Systems', selected: true })).toBeDefined();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Ore', selected: true })).toBeDefined();
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Systems' }));
  });
});
