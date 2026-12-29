// Form fields (AR-0050): text, number, select and checkbox, each with a visible label and optional
// hint and error, wired for screen readers (label `for`, aria-describedby, aria-invalid). Errors
// carry an icon and text, never color alone.
import { useId, type ReactNode } from 'react';
import { playPartCue, type CueProp } from './cues';
import styles from './Field.module.css';
import { Icon } from './Icon';

interface FieldFrame {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
  readonly required?: boolean;
}

function useFieldIds(hint?: string, error?: string) {
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return { id, hintId, errorId, describedBy };
}

function Frame({
  id,
  label,
  hint,
  hintId,
  error,
  errorId,
  children,
}: {
  readonly id: string;
  readonly label: string;
  readonly hint: string | undefined;
  readonly hintId: string | undefined;
  readonly error: string | undefined;
  readonly errorId: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {hint !== undefined && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      {children}
      {error !== undefined && (
        <span id={errorId} className={styles.error}>
          <Icon name="danger" />
          {error}
        </span>
      )}
    </div>
  );
}

export interface TextFieldProps extends FieldFrame {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly type?: 'text' | 'email' | 'password';
  readonly autoComplete?: string;
  readonly placeholder?: string;
}

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  type = 'text',
  ...rest
}: TextFieldProps) {
  const { id, hintId, errorId, describedBy } = useFieldIds(hint, error);
  return (
    <Frame {...{ id, label, hint, hintId, error, errorId }}>
      <input
        {...rest}
        id={id}
        className={styles.control}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy}
      />
    </Frame>
  );
}

export interface NumberFieldProps extends FieldFrame {
  /** `null` while the field is empty or not a number. */
  readonly value: number | null;
  readonly onChange: (value: number | null) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
}

/** A number field. ArrowUp and ArrowDown step the value within `min` and `max`. */
export function NumberField({
  label,
  hint,
  error,
  value,
  onChange,
  min,
  max,
  step = 1,
  ...rest
}: NumberFieldProps) {
  const { id, hintId, errorId, describedBy } = useFieldIds(hint, error);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <Frame {...{ id, label, hint, hintId, error, errorId }}>
      <input
        {...rest}
        id={id}
        className={styles.control}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        value={value === null ? '' : String(value)}
        onChange={(event) => {
          const text = event.target.value.trim();
          const parsed = text === '' ? null : Number(text);
          onChange(parsed === null || Number.isNaN(parsed) ? null : parsed);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          const delta = event.key === 'ArrowUp' ? step : -step;
          onChange(clamp((value ?? min ?? 0) + delta));
        }}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy}
      />
    </Frame>
  );
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export interface SelectProps extends FieldFrame {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly SelectOption[];
}

export function Select({ label, hint, error, value, onChange, options, ...rest }: SelectProps) {
  const { id, hintId, errorId, describedBy } = useFieldIds(hint, error);
  return (
    <Frame {...{ id, label, hint, hintId, error, errorId }}>
      <select
        {...rest}
        id={id}
        className={styles.control}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}

export interface CheckboxProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
  /** The cue a change plays (default `ui-toggle`, after `onChange`); null for none. */
  readonly cue?: CueProp;
}

export function Checkbox({ label, checked, onChange, hint, error, disabled, cue }: CheckboxProps) {
  const { id, hintId, errorId, describedBy } = useFieldIds(hint, error);
  return (
    <div className={styles.field}>
      <div className={styles.checkboxRow}>
        <input
          id={id}
          className={styles.checkbox}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => {
            onChange(event.target.checked);
            playPartCue(cue, 'ui-toggle');
          }}
          aria-describedby={describedBy}
          aria-invalid={error === undefined ? undefined : true}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {hint !== undefined && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      {error !== undefined && (
        <span id={errorId} className={styles.error}>
          <Icon name="danger" />
          {error}
        </span>
      )}
    </div>
  );
}
