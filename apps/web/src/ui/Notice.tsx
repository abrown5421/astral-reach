// Notice and Toast (AR-0050). A Notice is an inline message; a Toast is a short-lived one in a
// corner. Each tone has its own icon and a spoken label ("Warning: …"), so meaning never relies on
// color. Danger notices interrupt screen readers (role="alert"); the rest are polite. A toast plays
// its tone's cue when shown (AR-0398); `cue` changes it, and `cue: null` silences it.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { playPartCue, type CueProp } from './cues';
import type { CueId } from '../sound';
import { Button } from './Button';
import { Icon } from './Icon';
import styles from './Notice.module.css';

export type Tone = 'info' | 'success' | 'warning' | 'danger';

const TONE_LABEL: Record<Tone, string> = {
  info: 'Note',
  success: 'Done',
  warning: 'Warning',
  danger: 'Problem',
};

export interface NoticeProps {
  readonly tone?: Tone;
  readonly title?: string;
  readonly children?: ReactNode;
  /** A button (or a few) at the notice's right edge, centered vertically (AR-0392). */
  readonly action?: ReactNode;
  readonly onDismiss?: () => void;
  readonly className?: string | undefined;
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
  onDismiss,
  className,
}: NoticeProps) {
  // A title-only notice centers its icon, text and buttons on one line (AR-0392).
  const single = children === undefined || children === null || children === false;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={[styles.notice, styles[tone], single && styles.single, className]
        .filter(Boolean)
        .join(' ')}
    >
      <span className={styles.icon}>
        <Icon name={tone} />
      </span>
      <div className={styles.body}>
        <span className={styles.title}>
          <span>{TONE_LABEL[tone]}: </span>
          {title}
        </span>
        {children}
      </div>
      {action !== undefined && <div className={styles.action}>{action}</div>}
      {onDismiss !== undefined && (
        <Button variant="ghost" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss">
          <Icon name="close" />
        </Button>
      )}
    </div>
  );
}

/** The cue a toast plays by tone (AR-0398; 0122). */
export const TONE_CUE: Readonly<Record<Tone, CueId>> = {
  info: 'notify-general',
  success: 'notify-general',
  warning: 'notify-warning',
  danger: 'notify-critical',
};

export interface ToastInput {
  readonly tone?: Tone;
  /** The cue it plays instead of its tone's; null for none. */
  readonly cue?: CueProp;
  readonly title: string;
  readonly body?: string;
  /** How long it stays, in milliseconds; danger toasts stay until dismissed. */
  readonly durationMs?: number;
}

interface ToastEntry extends ToastInput {
  readonly id: number;
}

type ShowToast = (toast: ToastInput) => void;

const ToastContext = createContext<ShowToast | null>(null);

export const TOAST_DURATION_MS = 6000;

/** Holds the toasts and their live region. Wrap the app once. */
export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly ToastEntry[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const show = useCallback<ShowToast>((toast) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { ...toast, id }]);
    // Played as it's shown, not in an effect, so it plays once.
    playPartCue(toast.cue, TONE_CUE[toast.tone ?? 'info']);
  }, []);
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext value={value}>
      {children}
      <div className={styles.region} aria-label="Notifications" role="region">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
        ))}
      </div>
    </ToastContext>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  readonly toast: ToastEntry;
  readonly onDismiss: () => void;
}) {
  const tone = toast.tone ?? 'info';
  const duration = tone === 'danger' ? undefined : (toast.durationMs ?? TOAST_DURATION_MS);
  useEffect(() => {
    if (duration === undefined) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [duration, onDismiss]);
  return (
    <Notice tone={tone} title={toast.title} onDismiss={onDismiss} className={styles.toast}>
      {toast.body}
    </Notice>
  );
}

/** Shows a toast. Needs a ToastProvider above. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (show === null) throw new Error('useToast needs a ToastProvider above it.');
  return show;
}
