// Dialogs (AR-0050, AR-0056): modals over the page. Focus moves into one on open and is trapped
// there (Tab and Shift+Tab wrap), Escape closes it, and focus returns to what had it before.
// Rendered in a portal; the page behind is hidden from screen readers while open.
// - ConfirmDialog asks before an action (role alertdialog; Cancel gets the focus).
// - Dialog shows information, like the keyboard shortcuts (role dialog; Close gets the focus).
// Opening plays `ui-panel-open` and closing `ui-panel-close` (AR-0397); `cues` changes them, and
// `cues={null}` silences both. The dialog's own buttons don't click: the close cue answers them.
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { usePanelCues, type PanelCues } from './cues';
import styles from './Dialog.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * What every modal shares: hide the app, focus a start element, give focus back on close, and
 * play the open and close cues.
 */
export function useModal(
  open: boolean,
  start: RefObject<HTMLElement | null>,
  cues?: PanelCues | null,
) {
  usePanelCues(open, cues);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    root?.setAttribute('aria-hidden', 'true');
    start.current?.focus();
    return () => {
      root?.removeAttribute('aria-hidden');
      previous?.focus();
    };
  }, [open, start]);
}

/** Escape closes; Tab stays inside the dialog. */
export function trapKeys(event: KeyboardEvent, dialog: HTMLElement | null, onClose: () => void) {
  if (event.key === 'Escape') {
    event.stopPropagation();
    onClose();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (first === undefined || last === undefined) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly children: ReactNode;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  /** A danger confirm button for actions that destroy or can't be undone. */
  readonly danger?: boolean;
  readonly busy?: boolean;
  /** Keeps the confirm button disabled, e.g. until a typed confirmation matches (AR-0130). */
  readonly confirmDisabled?: boolean;
  /** The open and close cues (default the panel cues); null for none. */
  readonly cues?: PanelCues | null | undefined;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  confirmDisabled = false,
  cues,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useModal(open, cancelRef, cues);
  if (!open) return null;

  return createPortal(
    <div className={styles.backdrop}>
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className={styles.dialog}
        onKeyDown={(event) => trapKeys(event, dialogRef.current, onCancel)}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div id={bodyId}>{children}</div>
        <div className={styles.actions}>
          <Button ref={cancelRef} cue={null} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            busy={busy}
            disabled={confirmDisabled}
            cue={null}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export interface DialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly children: ReactNode;
  readonly closeLabel?: string;
  /** The open and close cues (default the panel cues); null for none. */
  readonly cues?: PanelCues | null | undefined;
  readonly onClose: () => void;
}

export function Dialog({
  open,
  title,
  children,
  closeLabel = 'Close',
  cues,
  onClose,
}: DialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModal(open, closeRef, cues);
  if (!open) return null;

  return createPortal(
    <div className={styles.backdrop}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onKeyDown={(event) => trapKeys(event, dialogRef.current, onClose)}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div>{children}</div>
        <div className={styles.actions}>
          <Button ref={closeRef} cue={null} onClick={onClose}>
            {closeLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
