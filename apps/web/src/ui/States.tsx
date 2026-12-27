// Loading, Empty and Error states (AR-0050), for any panel or screen waiting on data. Loading is a
// polite status; an error is an alert with its request ID (to quote when reporting it) and an
// optional retry.
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';
import styles from './States.module.css';

export function LoadingState({ label = 'Loading…' }: { readonly label?: string }) {
  return (
    <div role="status" className={styles.state}>
      <span className={styles.dots} aria-hidden="true">
        <span className={styles.dot} />
        <span className={styles.dot} />
        <span className={styles.dot} />
      </span>
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  children,
}: {
  readonly title: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className={styles.state}>
      <span className={styles.title}>{title}</span>
      {children}
    </div>
  );
}

export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly requestId?: string;
  readonly onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  requestId,
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className={[styles.state, styles.error].join(' ')}>
      <span className={styles.title}>
        <Icon name="danger" /> {title}
      </span>
      <span>{message}</span>
      {requestId !== undefined && <span className={styles.requestId}>Request ID: {requestId}</span>}
      {onRetry !== undefined && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}
