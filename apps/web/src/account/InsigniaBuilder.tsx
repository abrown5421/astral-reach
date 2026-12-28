// The Insignia builder (AR-0387, 0120) on the Account page: a large live preview and one picker
// per layer (frame, field, symbol) plus the four colors. Each picker is a group of radio buttons
// drawn as small Insignia, so arrow keys move through it and screen readers announce the part.
// Earned parts the player doesn't own show locked with how they're earned; store parts stay hidden
// until a store exists (Q109); retired parts show only while in use. Save sends the draft; "Use
// initials" goes back to the initials form. Leaving with unsaved changes asks first.
import {
  DEFAULT_INSIGNIA,
  INSIGNIA_COLORS,
  INSIGNIA_PARTS,
  partOwned,
  type Insignia as InsigniaData,
  type InsigniaColor,
  type InsigniaPart,
  type ProfileResponse,
} from '@astral-reach/sim';
import { useId, useState } from 'react';
import { useLeaveGuard } from '../app/leave-guard';
import { formErrors } from '../auth/form-errors';
import { Insignia, paletteColor } from '../brand/Insignia';
import { Button, Icon, Notice, Panel, Tabs, useToast } from '../ui';
import { useClearInsigniaMutation, useSaveInsigniaMutation } from './account-api';
import styles from './InsigniaBuilder.module.css';

type PartLayer = 'frame' | 'field' | 'symbol';
type ColorSlot = keyof InsigniaData['colors'];

const COLOR_SLOTS: readonly { readonly slot: ColorSlot; readonly label: string }[] = [
  { slot: 'field', label: 'Field' },
  { slot: 'pattern', label: 'Pattern' },
  { slot: 'symbol', label: 'Symbol' },
  { slot: 'edge', label: 'Edge' },
];

/** A palette name as words: "gold-300" is "Gold 300". */
export function colorName(color: InsigniaColor): string {
  const words = color.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Whether two Insignia look the same and carry the same Succession Mark. */
export function sameInsignia(a: InsigniaData, b: InsigniaData): boolean {
  return (
    a.frame === b.frame &&
    a.field === b.field &&
    a.symbol === b.symbol &&
    COLOR_SLOTS.every(({ slot }) => a.colors[slot] === b.colors[slot]) &&
    a.successionMark?.style === b.successionMark?.style &&
    a.successionMark?.galaxyId === b.successionMark?.galaxyId
  );
}

export interface InsigniaBuilderProps {
  readonly profile: ProfileResponse;
  /** The parts catalog; tests pass their own. */
  readonly catalog?: readonly InsigniaPart[];
}

export function InsigniaBuilder({ profile, catalog = INSIGNIA_PARTS }: InsigniaBuilderProps) {
  const toast = useToast();
  const saved = profile.insignia;
  const base = saved ?? DEFAULT_INSIGNIA;
  const [draft, setDraft] = useState<InsigniaData>(base);
  const [tab, setTab] = useState<string>('frame');
  const [error, setError] = useState<string | undefined>();
  const [save, saving] = useSaveInsigniaMutation();
  const [clear, clearing] = useClearInsigniaMutation();
  const dirty = !sameInsignia(draft, base);
  const name = profile.displayName ?? '';
  const guard = useLeaveGuard(dirty, {
    title: 'Leave without saving your Insignia?',
    body: <p>Your changes to the Insignia haven&apos;t been saved.</p>,
    leaveLabel: 'Leave without saving',
  });

  const partName = (layer: PartLayer) =>
    catalog.find((part) => part.layer === layer && part.id === draft[layer])?.name ?? draft[layer];
  const summary = `${partName('frame')} frame, ${partName('field')} field, ${partName('symbol')} symbol`;

  async function onSave() {
    const result = await save(draft);
    if ('error' in result) {
      setError(problem(result.error));
      return;
    }
    setError(undefined);
    toast({ tone: 'success', title: 'Insignia saved.' });
  }

  async function onUseInitials() {
    const result = await clear(undefined);
    if ('error' in result) {
      setError(problem(result.error));
      return;
    }
    setError(undefined);
    setDraft(DEFAULT_INSIGNIA);
    toast({ tone: 'success', title: 'Back to your initials.' });
  }

  const pick = (change: Partial<InsigniaData>) => setDraft((d) => ({ ...d, ...change }));
  const pickers = (layer: PartLayer, label: string) => ({
    id: layer,
    label,
    content: (
      <PartPicker
        layer={layer}
        legend={label}
        draft={draft}
        catalog={catalog}
        owned={profile.insigniaUnlocks}
        onPick={(id) => pick({ [layer]: id })}
      />
    ),
  });

  return (
    <Panel title="Insignia">
      <p className={styles.intro}>
        Your Insignia stands for you wherever other Commanders see you. Until you save one, your
        initials stand in.
      </p>
      <div className={styles.builder}>
        <div className={styles.preview}>
          <Insignia insignia={draft} displayName={name} size={160} label={`Preview: ${summary}`} />
          <p className={styles.summary} aria-live="polite">
            {summary}
          </p>
          <p className={styles.state}>
            {saved === null
              ? dirty
                ? 'Not saved yet: others see your initials.'
                : 'Others see your initials.'
              : dirty
                ? 'Unsaved changes.'
                : 'Saved.'}
          </p>
          {error !== undefined && <Notice tone="danger" title={error} />}
          <div className={styles.actions}>
            <Button
              variant="primary"
              busy={saving.isLoading}
              disabled={!dirty && saved !== null}
              onClick={() => void onSave()}
            >
              Save Insignia
            </Button>
            <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(base)}>
              Undo changes
            </Button>
            {saved !== null && (
              <Button busy={clearing.isLoading} onClick={() => void onUseInitials()}>
                Use initials
              </Button>
            )}
          </div>
        </div>
        <div className={styles.pickers}>
          <Tabs
            label="Insignia layers"
            selected={tab}
            onSelect={setTab}
            tabs={[
              pickers('frame', 'Frame'),
              pickers('field', 'Field'),
              pickers('symbol', 'Symbol'),
              {
                id: 'colors',
                label: 'Colors',
                content: (
                  <div className={styles.colors}>
                    {COLOR_SLOTS.map(({ slot, label }) => (
                      <ColorPicker
                        key={slot}
                        legend={`${label} color`}
                        value={draft.colors[slot]}
                        onPick={(color) => pick({ colors: { ...draft.colors, [slot]: color } })}
                      />
                    ))}
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>
      {guard}
    </Panel>
  );
}

/** The first field problem the API named, or its overall message. */
function problem(error: unknown): string {
  const e = formErrors(error);
  return Object.values(e.fields)[0] ?? e.form ?? 'Something went wrong. Try again.';
}

interface PartPickerProps {
  readonly layer: PartLayer;
  readonly legend: string;
  readonly draft: InsigniaData;
  readonly catalog: readonly InsigniaPart[];
  readonly owned: readonly string[];
  readonly onPick: (id: string) => void;
}

function PartPicker({ layer, legend, draft, catalog, owned, onPick }: PartPickerProps) {
  const name = useId();
  const parts = catalog.filter(
    (part) =>
      part.layer === layer &&
      part.source.kind !== 'store' &&
      (part.retired !== true || part.id === draft[layer]),
  );
  return (
    <fieldset className={styles.group}>
      <legend className="visually-hidden">{legend}</legend>
      <div className={styles.parts}>
        {parts.map((part) => {
          const locked = !partOwned(part, owned);
          const how = part.source.kind === 'earned' ? part.source.how : undefined;
          return (
            <label key={part.id} className={styles.part} data-locked={locked || undefined}>
              <input
                type="radio"
                className={`${styles.radio} visually-hidden`}
                name={name}
                value={part.id}
                checked={draft[layer] === part.id}
                disabled={locked}
                onChange={() => onPick(part.id)}
              />
              <Insignia insignia={{ ...draft, [layer]: part.id }} displayName="" size={56} />
              <span className={styles.partName}>{part.name}</span>
              {locked && (
                <span className={styles.lock}>
                  <Icon name="lock" size={14} />
                  <span>Locked: {how}</span>
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface ColorPickerProps {
  readonly legend: string;
  readonly value: InsigniaColor;
  readonly onPick: (color: InsigniaColor) => void;
}

function ColorPicker({ legend, value, onPick }: ColorPickerProps) {
  const name = useId();
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>
        {legend}: <span className={styles.colorValue}>{colorName(value)}</span>
      </legend>
      <div className={styles.swatches}>
        {INSIGNIA_COLORS.map((color) => (
          <label key={color} className={styles.swatch} title={colorName(color)}>
            <input
              type="radio"
              className={`${styles.radio} visually-hidden`}
              name={name}
              value={color}
              checked={value === color}
              onChange={() => onPick(color)}
            />
            <span className={styles.chip} style={{ background: paletteColor(color) }} />
            <span className="visually-hidden">{colorName(color)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
