// The Insignia (AR-0386, 0120): the player's avatar, drawn as SVG from its layers: the field (clipped
// to the frame's shape) with its pattern, the frame's edge, and the symbol. Colors are palette token
// names, painted as `var(--name)`. Without an Insignia it's the initials form (`Avatar`). Below
// DETAIL_MIN_SIZE pixels, patterns and inner rings are dropped so it stays legible. Decorative
// beside a name; labelled ("Insignia of …") when it stands alone.
import {
  INSIGNIA_DEFAULT_PARTS,
  type Insignia as InsigniaData,
  type InsigniaColor,
} from '@astral-reach/sim';
import { useId } from 'react';
import { Avatar } from './Avatar';
import { DETAIL_MIN_SIZE, FIELDS, FRAMES, SYMBOLS, type Paint } from './insignia-parts';
import styles from './Insignia.module.css';

/** A palette color name as a CSS value. */
export function paletteColor(name: InsigniaColor): string {
  return `var(--${name})`;
}

export interface InsigniaProps {
  /** The stored Insignia, or null for the initials form. */
  readonly insignia: InsigniaData | null;
  readonly displayName: string;
  /** Width and height in pixels. */
  readonly size?: number;
  readonly label?: string;
  readonly className?: string | undefined;
}

export function Insignia({ insignia, displayName, size = 36, label, className }: InsigniaProps) {
  const id = useId();
  if (insignia === null) {
    return label === undefined ? (
      <Avatar displayName={displayName} size={size} />
    ) : (
      <Avatar displayName={displayName} size={size} label={label} />
    );
  }
  const paint: Paint = {
    field: paletteColor(insignia.colors.field),
    pattern: paletteColor(insignia.colors.pattern),
    symbol: paletteColor(insignia.colors.symbol),
    edge: paletteColor(insignia.colors.edge),
  };
  const frame = FRAMES[insignia.frame] ?? FRAMES[INSIGNIA_DEFAULT_PARTS.frame];
  const field = FIELDS[insignia.field] ?? FIELDS[INSIGNIA_DEFAULT_PARTS.field];
  const symbol = SYMBOLS[insignia.symbol] ?? SYMBOLS[INSIGNIA_DEFAULT_PARTS.symbol];
  const detailed = size >= DETAIL_MIN_SIZE;
  const clip = `${id}-clip`;
  const a11y = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return (
    <svg
      className={[styles.insignia, className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      focusable="false"
      data-frame={insignia.frame}
      data-field={insignia.field}
      data-symbol={insignia.symbol}
      {...a11y}
    >
      <defs>
        <clipPath id={clip}>
          <path d={frame?.shape} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="100" height="100" style={{ fill: paint.field }} />
        {detailed && field?.(paint)}
      </g>
      <path
        d={frame?.shape}
        fill="none"
        style={{ stroke: paint.edge }}
        strokeWidth={detailed ? 3 : 5}
      />
      {detailed && frame?.detail?.(paint)}
      {symbol?.(paint)}
    </svg>
  );
}
