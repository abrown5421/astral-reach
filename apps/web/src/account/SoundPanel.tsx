// The Sound section of the Account page (AR-0396; 0122): sound on or off, a master volume and a
// volume per category, each with a sample, and a reset. Settings belong to this browser, not the
// account, so they apply at once and need no request.
import { useId } from 'react';
import {
  CATEGORIES,
  CATEGORY_LABEL,
  playCue,
  resetSoundSettings,
  updateSoundSettings,
  useSoundSettings,
  type Category,
  type CueId,
} from '../sound';
import { Button, Checkbox, Panel } from '../ui';
import styles from './SoundPanel.module.css';

/** The cue each category's "Play a sample" plays. */
export const SAMPLE_CUE: Readonly<Record<Category, CueId>> = {
  interface: 'ui-confirm',
  notifications: 'notify-general',
  events: 'progress-unlock',
};

export function SoundPanel() {
  const settings = useSoundSettings();
  return (
    <Panel
      title="Sound"
      actions={
        <Button variant="ghost" onClick={resetSoundSettings}>
          Reset to defaults
        </Button>
      }
    >
      <p className={styles.note}>These settings belong to this browser.</p>
      <Checkbox
        label="Sound effects"
        checked={settings.enabled}
        onChange={(enabled) => updateSoundSettings({ enabled })}
      />
      <div className={styles.sliders}>
        <Slider
          label="Master volume"
          value={settings.master}
          disabled={!settings.enabled}
          onChange={(master) => updateSoundSettings({ master })}
        />
        {CATEGORIES.map((category) => (
          <Slider
            key={category}
            label={CATEGORY_LABEL[category]}
            value={settings.categories[category]}
            disabled={!settings.enabled}
            onChange={(level) => updateSoundSettings({ category: { name: category, level } })}
            sample={() => playCue(SAMPLE_CUE[category])}
          />
        ))}
      </div>
    </Panel>
  );
}

function Slider({
  label,
  value,
  disabled,
  onChange,
  sample,
}: {
  readonly label: string;
  readonly value: number;
  readonly disabled: boolean;
  readonly onChange: (value: number) => void;
  readonly sample?: () => void;
}) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className={styles.slider}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        className={styles.range}
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        disabled={disabled}
        aria-valuetext={`${String(percent)}%`}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
      <output htmlFor={id} className={styles.value}>
        {percent}%
      </output>
      {sample !== undefined ? (
        <Button variant="ghost" disabled={disabled} cue={null} onClick={sample}>
          Play a sample<span className="visually-hidden"> of {label}</span>
        </Button>
      ) : (
        <span />
      )}
    </div>
  );
}
