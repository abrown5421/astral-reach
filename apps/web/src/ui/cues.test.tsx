import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setSoundPlayer, type SoundPlayer } from '../sound';
import { Button, ButtonLink } from './Button';
import type { CueProp, PanelCues } from './cues';
import { ConfirmDialog, Dialog } from './Dialog';
import { Checkbox } from './Field';
import { Sidebar } from './Sidebar';
import { Tabs } from './Tabs';

let played: string[] = [];

beforeEach(() => {
  played = [];
  setSoundPlayer({
    play: (cue: string) => {
      played.push(cue);
      return Promise.resolve();
    },
    playBatch: () => Promise.resolve(),
  } as unknown as SoundPlayer);
});
afterEach(() => setSoundPlayer(null));

/** Rendered in StrictMode, so a doubled effect would show as a doubled cue. */
function strict(ui: ReactNode) {
  return render(
    <StrictMode>
      <MemoryRouter>{ui}</MemoryRouter>
    </StrictMode>,
  );
}

describe('interface cues of the base UI parts', () => {
  it('Button and ButtonLink click; cue changes or silences it', async () => {
    const user = userEvent.setup();
    strict(
      <>
        <Button>Plain</Button>
        <Button cue="ui-confirm">Changed</Button>
        <Button cue={null}>Silent</Button>
        <Button busy>Busy</Button>
        <Button disabled>Disabled</Button>
        <ButtonLink to="/elsewhere">Link</ButtonLink>
      </>,
    );
    for (const name of ['Plain', 'Changed', 'Silent', 'Busy', 'Disabled', 'Link']) {
      await user.click(screen.getByText(name));
    }
    expect(played).toEqual(['ui-click', 'ui-confirm', 'ui-click']);
  });

  it('Tabs toggle when another tab is chosen, not when the same one is', async () => {
    function Harness({ cue }: { readonly cue?: CueProp }) {
      const [selected, setSelected] = useState('a');
      const tabs = [
        { id: 'a', label: 'Alpha', content: 'A' },
        { id: 'b', label: 'Beta', content: 'B' },
      ];
      return <Tabs label="Tabs" tabs={tabs} selected={selected} onSelect={setSelected} cue={cue} />;
    }
    const user = userEvent.setup();
    const { unmount } = strict(<Harness />);
    await user.click(screen.getByRole('tab', { name: 'Alpha' }));
    await user.click(screen.getByRole('tab', { name: 'Beta' }));
    await user.keyboard('{ArrowLeft}');
    expect(played).toEqual(['ui-toggle', 'ui-toggle']);
    unmount();
    strict(<Harness cue={null} />);
    await user.click(screen.getByRole('tab', { name: 'Beta' }));
    expect(played).toHaveLength(2);
  });

  it('Checkbox toggles after its change, so turning sound on is heard', async () => {
    const order: string[] = [];
    function Harness({ cue }: { readonly cue?: CueProp }) {
      const [checked, setChecked] = useState(false);
      return (
        <Checkbox
          label={cue === null ? 'Silent' : 'Loud'}
          checked={checked}
          cue={cue}
          onChange={(next) => {
            order.push(`change:${played.length}`);
            setChecked(next);
          }}
        />
      );
    }
    const user = userEvent.setup();
    strict(
      <>
        <Harness />
        <Harness cue={null} />
      </>,
    );
    await user.click(screen.getByLabelText('Loud'));
    await user.click(screen.getByLabelText('Silent'));
    expect(played).toEqual(['ui-toggle']);
    expect(order[0]).toBe('change:0');
  });

  it.each([
    ['Dialog', undefined, ['ui-panel-open', 'ui-panel-close']],
    ['ConfirmDialog', undefined, ['ui-panel-open', 'ui-panel-close']],
    ['Sidebar', undefined, ['ui-panel-open', 'ui-panel-close']],
    ['Dialog', { open: 'progress-unlock', close: null }, ['progress-unlock']],
    ['Sidebar', null, []],
  ] as const)(
    '%s plays each panel cue once, and only once (cues %j)',
    async (part, cues: PanelCues | null | undefined, expected) => {
      function Harness() {
        const [open, setOpen] = useState(false);
        const close = () => setOpen(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            {part === 'Dialog' && (
              <Dialog open={open} title="Shortcuts" cues={cues} onClose={close}>
                Body
              </Dialog>
            )}
            {part === 'ConfirmDialog' && (
              <ConfirmDialog
                open={open}
                title="Sure?"
                confirmLabel="Close"
                cues={cues}
                onConfirm={close}
                onCancel={close}
              >
                Body
              </ConfirmDialog>
            )}
            {part === 'Sidebar' && (
              <Sidebar open={open} title="Menu" cues={cues} onClose={close}>
                Body
              </Sidebar>
            )}
          </>
        );
      }
      const user = userEvent.setup();
      strict(<Harness />);
      expect(played).toEqual([]);
      await user.click(screen.getByRole('button', { name: 'Open' }));
      // The dialog's own buttons don't click: the close cue answers them.
      await user.click(screen.getAllByRole('button', { name: 'Close' })[0] as HTMLElement);
      expect(played).toEqual(expected);
    },
  );
});
