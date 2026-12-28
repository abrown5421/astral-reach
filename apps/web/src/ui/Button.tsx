// Button (AR-0050, AR-0378): steel by default; primary (the screen's main action), exceptional (gold,
// for significant actions only, 0118), danger, secondary (minimal) and ghost; disabled and busy.
// A busy button stays focusable (aria-disabled, aria-busy) so keyboard focus isn't lost while the
// action runs, but ignores clicks; `busyLabel` says what is happening.
// ButtonLink (AR-0383) is a link that looks like a button, for actions that go to another page.
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import { Link } from 'react-router';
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

function buttonClasses(variant: ButtonVariant, className: string | undefined): string {
  return [styles.button, variant === 'standard' ? undefined : styles[variant], className]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonLinkProps {
  readonly to: string;
  readonly variant?: ButtonVariant;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

export function ButtonLink({ to, variant = 'standard', className, children }: ButtonLinkProps) {
  return (
    <Link to={to} className={buttonClasses(variant, className)}>
      {children}
    </Link>
  );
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
  const classes = buttonClasses(variant, className);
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
