// Build-time settings (AR-0048), read through Vite's environment handling: `import.meta.env` is
// replaced when the app is built, so nothing here is read at run time.

export const settings = {
  /** The API, always on the app's own address (0091): Vite forwards it locally, Render rewrites it. */
  apiBase: '/api',
  /** A development build (`vite`), not a production build (`vite build`). */
  devBuild: import.meta.env.DEV,
} as const;

/** The API base as an absolute URL on this page's own origin (fetch needs one outside browsers). */
export function apiBaseUrl(origin: string = window.location.origin): string {
  return new URL(settings.apiBase, origin).href;
}
