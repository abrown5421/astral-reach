import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Checkbox, NumberField, Select, TextField } from './Field';

function ControlledText() {
  const [value, setValue] = useState('');
  return (
    <TextField
      label="Commander name"
      hint="Shown to other Commanders"
      error={value.length > 5 ? 'At most 5 characters' : undefined}
      value={value}
      onChange={setValue}
    />
  );
}

function ControlledNumber() {
  const [value, setValue] = useState<number | null>(2);
  return <NumberField label="Probes" min={0} max={3} value={value} onChange={setValue} />;
}

describe('TextField', () => {
  it('is labeled, described by its hint, and types from the keyboard', async () => {
    const user = userEvent.setup();
    render(<ControlledText />);
    const input = screen.getByRole('textbox', { name: 'Commander name' });
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('Shown to other Commanders').id).toBe(
      input.getAttribute('aria-describedby'),
    );
    await user.tab();
    expect(document.activeElement).toBe(input);
    await user.keyboard('Vega');
    expect((input as HTMLInputElement).value).toBe('Vega');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('marks an error with text, linked to the field', async () => {
    const user = userEvent.setup();
    render(<ControlledText />);
    const input = screen.getByRole('textbox', { name: 'Commander name' });
    await user.type(input, 'Andromeda');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const error = screen.getByText('At most 5 characters');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(error.closest('span')?.id);
  });
});

describe('NumberField', () => {
  it('is a labeled spinbutton stepped by the arrow keys within its range', async () => {
    const user = userEvent.setup();
    render(<ControlledNumber />);
    const input = screen.getByRole('spinbutton', { name: 'Probes' });
    await user.tab();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(input.getAttribute('aria-valuenow')).toBe('3');
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(input.getAttribute('aria-valuenow')).toBe('0');
  });

  it('is empty, not zero, when cleared', async () => {
    const user = userEvent.setup();
    render(<ControlledNumber />);
    const input = screen.getByRole('spinbutton', { name: 'Probes' }) as HTMLInputElement;
    await user.clear(input);
    expect(input.value).toBe('');
    expect(input.getAttribute('aria-valuenow')).toBeNull();
  });
});

describe('Select', () => {
  it('is a labeled combobox chosen from the keyboard', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('survey');
      return (
        <Select
          label="Order"
          value={value}
          onChange={setValue}
          options={[
            { value: 'survey', label: 'Survey' },
            { value: 'mine', label: 'Mine' },
          ]}
        />
      );
    }
    render(<Controlled />);
    const select = screen.getByRole('combobox', { name: 'Order' }) as HTMLSelectElement;
    await user.selectOptions(select, 'Mine');
    expect(select.value).toBe('mine');
  });
});

describe('Checkbox', () => {
  it('is labeled and toggled with Space', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [checked, setChecked] = useState(false);
      return <Checkbox label="Show estimates" checked={checked} onChange={setChecked} />;
    }
    render(<Controlled />);
    const box = screen.getByRole('checkbox', { name: 'Show estimates' }) as HTMLInputElement;
    await user.tab();
    await user.keyboard(' ');
    expect(box.checked).toBe(true);
  });
});
