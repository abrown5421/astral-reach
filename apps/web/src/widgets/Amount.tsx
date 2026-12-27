// Amount and range (AR-0051). Every amount uses one rounding rule (format.ts). A range shows an
// uncertain value as fog of war and survey estimates need: an exact amount, a span ("3–5 kg"), a
// best guess in words ("likely frigates"), or unknown. Uncertain values are marked in words and
// style (italic), not by color.
import { formatAmount, formatNumber, unitFor, type Unit } from './format';
import styles from './Amount.module.css';

export function Amount({ value, unit }: { readonly value: number; readonly unit: Unit }) {
  return <span className={styles.amount}>{formatAmount(value, unit)}</span>;
}

/** A value as far as the Commander knows it. */
export type Estimate =
  | { readonly kind: 'exact'; readonly value: number }
  | { readonly kind: 'range'; readonly min: number; readonly max: number }
  | { readonly kind: 'likely'; readonly guess: string }
  | { readonly kind: 'unknown' };

export function Range({ estimate, unit }: { readonly estimate: Estimate; readonly unit?: Unit }) {
  const unitText = (n: number) => (unit === undefined ? '' : ` ${unitFor(n, unit)}`);
  switch (estimate.kind) {
    case 'exact':
      return (
        <span
          className={styles.amount}
        >{`${formatNumber(estimate.value)}${unitText(estimate.value)}`}</span>
      );
    case 'range': {
      const { min, max } = estimate;
      if (formatNumber(min) === formatNumber(max)) {
        return <span className={styles.amount}>{`${formatNumber(min)}${unitText(min)}`}</span>;
      }
      return (
        <span
          className={[styles.amount, styles.estimate].join(' ')}
          aria-label={`between ${formatNumber(min)} and ${formatNumber(max)}${unitText(max)}`}
        >
          {`${formatNumber(min)}–${formatNumber(max)}${unitText(max)}`}
        </span>
      );
    }
    case 'likely':
      return <span className={styles.estimate}>{`likely ${estimate.guess}`}</span>;
    case 'unknown':
      return <span className={styles.estimate}>Unknown</span>;
  }
}
