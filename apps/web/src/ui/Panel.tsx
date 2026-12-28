// Panel (AR-0050, AR-0378): a titled section of the console. Its heading names the region for screen
// readers. Variants (0118): standard (square steel card), framed (an important panel: two cut
// corners and a gold registration mark) and exceptional (gold trim, for milestones and A.R.I.).
import { useId, type ReactNode } from 'react';
import styles from './Panel.module.css';

export type PanelVariant = 'standard' | 'framed' | 'exceptional';

export interface PanelProps {
  readonly title: string;
  readonly actions?: ReactNode;
  readonly variant?: PanelVariant;
  readonly children: ReactNode;
}

export function Panel({ title, actions, variant = 'standard', children }: PanelProps) {
  const headingId = useId();
  const classes = [styles.panel, variant === 'standard' ? undefined : styles[variant]]
    .filter(Boolean)
    .join(' ');
  return (
    <section className={classes} aria-labelledby={headingId}>
      <header className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        {actions !== undefined && <div className={styles.actions}>{actions}</div>}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
