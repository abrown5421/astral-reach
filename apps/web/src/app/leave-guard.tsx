// Asking before leaving a page with unsaved changes (AR-0387). The app uses a declarative router,
// which can't block navigation, so while `active` this catches clicks on same-site links (the bar,
// the account menu) and asks first, and asks the browser to confirm a reload or a closed tab.
// Modified clicks (new tab or window) and the browser's back button aren't caught.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ConfirmDialog } from '../ui';

export interface LeaveGuardText {
  readonly title: string;
  readonly body: ReactNode;
  readonly leaveLabel?: string;
}

export function useLeaveGuard(active: boolean, text: LeaveGuardText): ReactNode {
  const navigate = useNavigate();
  const location = useLocation();
  const here = location.pathname + location.search + location.hash;
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return undefined;
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      if ((link.target !== '' && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === here) return;
      event.preventDefault();
      setPending(to);
    }
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [active, here]);

  return (
    <ConfirmDialog
      open={pending !== null}
      title={text.title}
      confirmLabel={text.leaveLabel ?? 'Leave'}
      cancelLabel="Stay"
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const to = pending;
        setPending(null);
        if (to !== null) void navigate(to);
      }}
    >
      {text.body}
    </ConfirmDialog>
  );
}
