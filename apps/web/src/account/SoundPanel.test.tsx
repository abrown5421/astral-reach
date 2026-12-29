import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SOUND_SETTINGS, getSoundSettings, setSoundPlayer, SoundPlayer } from '../sound';
import { reloadSoundSettings } from '../sound/settings';
import { SAMPLE_CUE, SoundPanel } from './SoundPanel';

describe('the Sound section (AR-0396)', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadSoundSettings();
  });

  it('turns sound effects off and on, and remembers it', async () => {
    render(<SoundPanel />);
    const toggle = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Sound effects' });
    expect(toggle.checked).toBe(true);
    await userEvent.click(toggle);
    expect(getSoundSettings().enabled).toBe(false);
    reloadSoundSettings();
    expect(getSoundSettings().enabled).toBe(false);
    // Volumes can't be changed while sound is off.
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Master volume' }).disabled).toBe(
      true,
    );
  });

  it('changes each volume on its own, shown as a percentage', () => {
    render(<SoundPanel />);
    fireEvent.change(screen.getByRole('slider', { name: 'Events' }), { target: { value: '40' } });
    expect(getSoundSettings().categories).toEqual({ interface: 1, notifications: 1, events: 0.4 });
    expect(getSoundSettings().master).toBe(0.6);
    expect(screen.getByRole('slider', { name: 'Events' }).getAttribute('aria-valuetext')).toBe(
      '40%',
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Master volume' }), {
      target: { value: '85' },
    });
    expect(getSoundSettings().master).toBe(0.85);
  });

  it('plays a sample from each category', async () => {
    const play = vi.fn<(cue: string) => Promise<void>>(() => Promise.resolve());
    setSoundPlayer({ play, playBatch: vi.fn() } as unknown as SoundPlayer);
    render(<SoundPanel />);
    await userEvent.click(screen.getByRole('button', { name: 'Play a sample of Notifications' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play a sample of Events' }));
    expect(play.mock.calls.map(([cue]) => cue)).toEqual(
      expect.arrayContaining([SAMPLE_CUE.notifications, SAMPLE_CUE.events]),
    );
    setSoundPlayer(null);
  });

  it('resets to the defaults', async () => {
    render(<SoundPanel />);
    fireEvent.change(screen.getByRole('slider', { name: 'Interface' }), {
      target: { value: '10' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(getSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('says the settings belong to this browser', () => {
    render(<SoundPanel />);
    expect(screen.getByText('These settings belong to this browser.')).toBeTruthy();
  });
});
