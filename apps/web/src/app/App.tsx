// The app's routes (AR-0048). Screens arrive with later E05 tickets, each in its area's folder.
// Dev pages (under /dev) exist only in development builds.
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { SessionRedirect, SIGN_IN_PATH } from '../auth/SessionRedirect';
import { SignInPage } from '../auth/SignInPage';
import { Home } from '../home/Home';

// `import.meta.env.DEV` is replaced at build time, so production builds drop the dev pages entirely.
const TokensPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/TokensPage')).TokensPage }))
  : null;
const GalleryPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/GalleryPage')).GalleryPage }))
  : null;

export function App() {
  return (
    <>
      <SessionRedirect />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path={SIGN_IN_PATH} element={<SignInPage />} />
        {TokensPage !== null && (
          <Route
            path="/dev/tokens"
            element={
              <Suspense fallback={null}>
                <TokensPage />
              </Suspense>
            }
          />
        )}
        {GalleryPage !== null && (
          <Route
            path="/dev/gallery"
            element={
              <Suspense fallback={null}>
                <GalleryPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

function NotFound() {
  return (
    <main>
      <h1>Page not found</h1>
    </main>
  );
}
