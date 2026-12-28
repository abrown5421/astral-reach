// The emblem (AR-0378, AR-0379; 0118): the game's logo and A.R.I.'s seal, from the developer's
// artwork (apps/web/brand-source/emblem.png, cropped and resized to WebP). The smallest file that
// stays sharp on a high-density screen is chosen for the size asked.
import emblem160 from './emblem-160.webp';
import emblem64 from './emblem-64.webp';
import emblem640 from './emblem-640.webp';

/** The artwork's width over its height. */
const ASPECT = 1257 / 1203;

export interface EmblemProps {
  /** Displayed width in CSS pixels. */
  readonly size: number;
  /** What the emblem stands for, when it carries meaning; decorative (hidden) by default. */
  readonly label?: string;
  readonly className?: string | undefined;
}

/** The file for a displayed width: at least twice as wide, for high-density screens. */
export function emblemSource(size: number): string {
  if (size * 2 <= 64) return emblem64;
  if (size * 2 <= 160) return emblem160;
  return emblem640;
}

export function Emblem({ size, label, className }: EmblemProps) {
  return (
    <img
      className={className}
      src={emblemSource(size)}
      width={size}
      height={Math.round(size / ASPECT)}
      alt={label ?? ''}
      aria-hidden={label === undefined ? true : undefined}
      decoding="async"
      draggable={false}
    />
  );
}
