// The app's routes (AR-0048, AR-0053). The signed-out area (sign-in, sign-up), the signed-in area
// (my galaxies, the account) in the app frame, and the HUD for one galaxy with its own frame.
// Dev pages (under /dev) exist only in development builds.
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { AccountPage } from '../account/AccountPage';
import { ResetPasswordPage } from '../account/ResetPasswordPage';
import { VerifyEmailPage } from '../account/VerifyEmailPage';
import { HomeRedirect, RequireSession, RequireSignedOut } from '../auth/RequireSession';
import { SessionCacheReset } from '../auth/SessionCacheReset';
import { SignInPage } from '../auth/SignInPage';
import { SignUpPage } from '../auth/SignUpPage';
import { ContinueSignUpPage } from '../auth/ContinueSignUpPage';
import { AppFrame, PublicFrame } from '../frame/AppFrame';
import { AuthFrame } from '../frame/AuthFrame';
import { SmallScreenGate } from '../frame/SmallScreenNotice';
import { BeginExpeditionPage } from '../galaxies/BeginExpeditionPage';
import { JoinGalaxyPage } from '../galaxies/JoinGalaxyPage';
import { MyGalaxies } from '../galaxies/MyGalaxies';
import { HudPage } from '../hud/HudPage';
import { NotFound } from './NotFound';
import { PATHS } from './paths';

// `import.meta.env.DEV` is replaced at build time, so production builds drop the dev pages entirely.
const TokensPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/TokensPage')).TokensPage }))
  : null;
const MapDemoPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/MapDemoPage')).MapDemoPage }))
  : null;
// The debug panel (AR-0061) is a separate chunk that production builds leave out entirely.
const DebugPanel = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../debug/DebugPanel')).DebugPanel }))
  : null;
const GalleryPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/GalleryPage')).GalleryPage }))
  : null;

export function App() {
  return (
    <SmallScreenGate>
      <SessionCacheReset />
      {DebugPanel !== null && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
      <Routes>
        <Route path={PATHS.home} element={<HomeRedirect />} />
        <Route element={<RequireSignedOut />}>
          <Route element={<AuthFrame />}>
            <Route path={PATHS.signIn} element={<SignInPage />} />
            <Route path={PATHS.signUp} element={<SignUpPage />} />
            <Route path={PATHS.continueSignUp} element={<ContinueSignUpPage />} />
          </Route>
        </Route>
        {/* The email links work signed in or out. */}
        <Route element={<PublicFrame />}>
          <Route path={PATHS.verifyEmail} element={<VerifyEmailPage />} />
          <Route path={PATHS.resetPassword} element={<ResetPasswordPage />} />
        </Route>
        <Route element={<RequireSession />}>
          <Route element={<AppFrame />}>
            <Route path={PATHS.galaxies} element={<MyGalaxies />} />
            <Route path={PATHS.beginExpedition} element={<BeginExpeditionPage />} />
            <Route path={PATHS.joinGalaxy} element={<JoinGalaxyPage />} />
            <Route path={PATHS.account} element={<AccountPage />} />
          </Route>
          <Route path="/galaxy/:galaxyId/:panelId?/:detailId?" element={<HudPage />} />
        </Route>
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
        {MapDemoPage !== null && (
          <Route
            path="/dev/map"
            element={
              <Suspense fallback={null}>
                <MapDemoPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </SmallScreenGate>
  );
}
