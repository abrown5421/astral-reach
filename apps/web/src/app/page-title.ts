// Page titles (AR-0053): each route names itself, so screen readers announce the change and the
// browser history reads well.
import { useEffect } from 'react';

export const APP_NAME = 'Astral Reach';

export function pageTitle(title: string): string {
  return title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`;
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);
}
