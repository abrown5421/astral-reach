// The API serves the built web app (AR-0376, decision 0117): the game has one address, so the
// browser's calls to `/api` are same-origin and pass through Render's proxies only once (0114).
// Uses Express's own static file serving. Only mounted when WEB_APP_DIR is set; tests and local
// `npm run api` leave it unset, and the web app's dev server serves the app instead.
//
// Real files are served as they are. Vite puts content-hashed files under /assets/, so they are
// cached for a year; every other page is revalidated on each load, so a deploy reaches players at
// once. Any other GET (a deep link) gets index.html for client-side routing, except the API's own
// paths, which always reach its JSON 404.

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import express, { Router, type Response } from 'express';

/**
 * The content security policy for the app's pages: its own scripts, styles, images and API
 * calls only, and it can't be framed. The API's JSON responses keep their stricter policy.
 */
export const WEB_APP_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

export const ASSET_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const PAGE_CACHE_CONTROL = 'no-cache';

/** Paths that belong to the API: never answered with the app. */
function isApiPath(path: string): boolean {
  return path === '/api' || path.startsWith('/api/') || path === '/health' || path === '/ready';
}

function isAssetPath(path: string): boolean {
  return path.startsWith('/assets/');
}

function pageHeaders(res: Response, cacheControl: string): void {
  res.setHeader('Content-Security-Policy', WEB_APP_CONTENT_SECURITY_POLICY);
  res.setHeader('Cache-Control', cacheControl);
}

/** Thrown at startup when WEB_APP_DIR doesn't hold a built app. */
export class WebAppMissingError extends Error {
  constructor(dir: string) {
    super(`WEB_APP_DIR has no index.html: ${dir}. Build the web app first (npx nx run web:build).`);
    this.name = 'WebAppMissingError';
  }
}

/** Serves the built app in `dir` (relative paths resolve from the working directory). */
export function webAppRoutes(dir: string): Router {
  const root = resolve(dir);
  const indexFile = join(root, 'index.html');
  if (!existsSync(indexFile)) throw new WebAppMissingError(root);

  const router = Router();
  const files = express.static(root, {
    index: false,
    redirect: false,
    cacheControl: false,
    setHeaders: (res, filePath) => {
      const relative = filePath.slice(root.length).replaceAll('\\', '/');
      pageHeaders(res, isAssetPath(relative) ? ASSET_CACHE_CONTROL : PAGE_CACHE_CONTROL);
    },
  });

  router.use((req, res, next) => {
    if (isApiPath(req.path)) {
      next();
      return;
    }
    files(req, res, next);
  });

  // The app fallback: any other page loads the app, which routes on the client. A missing file
  // under /assets/ is a real 404, not the app, so a stale page never gets HTML for a script.
  router.use((req, res, next) => {
    const isRead = req.method === 'GET' || req.method === 'HEAD';
    if (!isRead || isApiPath(req.path) || isAssetPath(req.path)) {
      next();
      return;
    }
    pageHeaders(res, PAGE_CACHE_CONTROL);
    res.sendFile(indexFile, { cacheControl: false }, (error) => {
      if (error !== undefined && !res.headersSent) next(error);
    });
  });

  return router;
}
