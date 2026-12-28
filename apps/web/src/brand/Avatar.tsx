// The Insignia's initials form (AR-0383, 0120): up to two letters from the display name, silver on
// a dark steel disc with a thin gold ring. The Insignia renderer (AR-0386) draws built Insignias and
// falls back to this. Decorative unless labelled: beside a name it repeats nothing.
import styles from './Avatar.module.css';

const LETTER = /[\p{L}\p{N}]/u;

/** "Commander Vale" → "CV"; "Vale" → "VA"; letters and digits only, so emoji and marks are skipped. */
export function initials(displayName: string): string {
  const words = displayName
    .split(/\s+/)
    .map((word) => Array.from(word).filter((ch) => LETTER.test(ch)))
    .filter((letters) => letters.length > 0);
  const [first, second] = words;
  if (first === undefined) return '?';
  const picked = second === undefined ? first.slice(0, 2) : [first[0], second[0]];
  return picked.join('').toLocaleUpperCase();
}

export interface AvatarProps {
  readonly displayName: string;
  /** Diameter in pixels. */
  readonly size?: number;
  /** Set when the avatar stands alone; omitted, it's hidden from screen readers. */
  readonly label?: string;
}

export function Avatar({ displayName, size = 36, label }: AvatarProps) {
  const text = initials(displayName);
  const a11y = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return (
    <svg
      className={styles.avatar}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      focusable="false"
      {...a11y}
    >
      <circle className={styles.disc} cx="20" cy="20" r="18.5" />
      <circle className={styles.ring} cx="20" cy="20" r="18.5" />
      <text
        className={styles.initials}
        x="20"
        y="20"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={text.length > 1 ? 15 : 18}
      >
        {text}
      </text>
    </svg>
  );
}
