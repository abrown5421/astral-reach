// Button (AR-0050, AR-0378): steel by default; primary (the screen's main action), exceptional (gold,
// for significant actions only, 0118), danger, secondary (minimal) and ghost; disabled and busy.
// A busy button stays focusable (aria-disabled, aria-busy) so keyboard focus isn't lost while the
// action runs, but ignores clicks; `busyLabel` says what is happening.
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import styles from './Button.module.css';

export type ButtonVariant =
  'standard' | 'primary' | 'exceptional' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  readonly variant?: ButtonVariant;
  readonly busy?: boolean;
  readonly busyLabel?: string;
  readonly ref?: Ref<HTMLButtonElement>;
  readonly children: ReactNode;
}

export function Button({
  variant = 'standard',
  busy = false,
  busyLabel,
  type = 'button',
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, variant === 'standard' ? undefined : styles[variant], className]
    .filter(Boolean)
    .join(' ');
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (busy) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      onClick={handleClick}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
    >
      {busy && <span className={styles.spinner} aria-hidden="true" />}
      {busy && busyLabel !== undefined ? busyLabel : children}
    </button>
  );
}
