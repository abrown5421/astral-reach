// Sidebar (AR-0383, 0120): a panel that slides in from the right over the page, for menus such as
// the account menu. It's a modal dialog like Dialog: focus moves to its close button and stays
// inside, Escape or a click on the backdrop closes it, and focus returns to what opened it.
// Reduced motion turns the slide off (the duration tokens are zero). Opening and closing play the
// panel cues (AR-0397); `cues` changes them, and `cues={null}` silences both.
import { useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { trapKeys, useModal } from './Dialog';
import type { PanelCues } from './cues';
import { Icon } from './Icon';
import styles from './Sidebar.module.css';

export interface SidebarProps {
  readonly open: boolean;
  /** Names the sidebar for screen readers; shown at its top. */
  readonly title: string;
  readonly id?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  /** Pinned to the bottom, such as a sign-out button. */
  readonly footer?: ReactNode;
  /** The open and close cues (default the panel cues); null for none. */
  readonly cues?: PanelCues | null | undefined;
}

export function Sidebar({ open, title, id, onClose, children, footer, cues }: SidebarProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModal(open, closeRef, cues);
  if (!open) return null;

  function onBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return createPortal(
    <div className={styles.backdrop} onMouseDown={onBackdrop}>
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.panel}
        onKeyDown={(event) => trapKeys(event, panelRef.current, onClose)}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose}>
            <Icon name="close" />
            <span className="visually-hidden">Close</span>
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer !== undefined && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
