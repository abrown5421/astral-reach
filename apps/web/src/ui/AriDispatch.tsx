// An A.R.I. dispatch (AR-0378, 0118): how the Astral Reach Institute addresses a Commander. A formal
// document: the emblem as a gold seal, the Institute's name, a reference number, the subject, the
// body, and a "Response required" line when it asks for one. The game's A.R.I. Orders and notices
// use it once they exist.
import { useId, type ReactNode } from 'react';
import { Emblem } from '../brand/Emblem';
import styles from './AriDispatch.module.css';

export interface AriDispatchProps {
  /** The dispatch's reference, e.g. "ARI-0080". */
  readonly reference: string;
  /** The subject line. */
  readonly subject: string;
  /** When it was issued, already formatted (game date). */
  readonly issued?: ReactNode;
  /** Whether the Commander is asked to respond. */
  readonly responseRequired?: boolean;
  /** Buttons for the response, if any. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export function AriDispatch({
  reference,
  subject,
  issued,
  responseRequired = false,
  actions,
  children,
}: AriDispatchProps) {
  const subjectId = useId();
  return (
    <article className={styles.dispatch} aria-labelledby={subjectId}>
      <header className={styles.letterhead}>
        <Emblem size={56} className={styles.seal} />
        <div>
          <p className={styles.institute}>Astral Reach Institute</p>
          <p className={styles.meta}>
            <span>Official dispatch</span>
            <span aria-hidden="true">·</span>
            <span>{reference}</span>
            {issued !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>{issued}</span>
              </>
            )}
          </p>
        </div>
      </header>
      <h3 id={subjectId} className={styles.subject}>
        {subject}
      </h3>
      <div className={styles.body}>{children}</div>
      {(responseRequired || actions !== undefined) && (
        <footer className={styles.footer}>
          {responseRequired && <p className={styles.response}>Response required</p>}
          {actions !== undefined && <div className={styles.actions}>{actions}</div>}
        </footer>
      )}
    </article>
  );
}
