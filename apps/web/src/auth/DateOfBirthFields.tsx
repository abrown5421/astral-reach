// The neutral date-of-birth step (AR-0027, 0053), shared by every sign-up: day, month and year,
// with no hint of the required age. `dateOfBirth` joins them as the API expects.
import { Icon, Select, TextField } from '../ui';
import styles from './AuthForm.module.css';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** `YYYY-MM-DD` from the three fields, or '' while any is empty. */
export function dateOfBirth(year: string, month: string, day: string): string {
  if (year.trim() === '' || month === '' || day.trim() === '') return '';
  return `${year.trim().padStart(4, '0')}-${month.padStart(2, '0')}-${day.trim().padStart(2, '0')}`;
}

export interface DateOfBirthFieldsProps {
  readonly day: string;
  readonly month: string;
  readonly year: string;
  readonly onDay: (value: string) => void;
  readonly onMonth: (value: string) => void;
  readonly onYear: (value: string) => void;
  readonly error?: string | undefined;
}

export function DateOfBirthFields({
  day,
  month,
  year,
  onDay,
  onMonth,
  onYear,
  error,
}: DateOfBirthFieldsProps) {
  return (
    <>
      <fieldset
        className={styles.dob}
        aria-describedby={error !== undefined ? 'dob-error' : undefined}
      >
        <legend>Date of birth</legend>
        <TextField label="Day" value={day} onChange={onDay} autoComplete="bday-day" />
        <Select
          label="Month"
          value={month}
          onChange={onMonth}
          options={[
            { value: '', label: 'Choose…' },
            ...MONTHS.map((m, i) => ({ value: String(i + 1), label: m })),
          ]}
        />
        <TextField label="Year" value={year} onChange={onYear} autoComplete="bday-year" />
      </fieldset>
      {error !== undefined && (
        <p id="dob-error" className={styles.error}>
          <Icon name="danger" />
          {error}
        </p>
      )}
    </>
  );
}
