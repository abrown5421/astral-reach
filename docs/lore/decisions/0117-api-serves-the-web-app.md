# 0117 — The API serves the web app on Render

Status: Accepted
Date: 2026-12-28
Area: Technical
Amends: [0031](0031-hosting.md) (no separate static site), [0091](0091-no-custom-domain-yet.md) (its fallback is taken)
Related: [0114](0114-trust-proxy-hops-on-render.md)

## Context
[0091](0091-no-custom-domain-yet.md) puts the web app and the API on one address so the refresh cookie stays first-party. On Render that was a static site whose `/api/*` rewrite forwarded to the API service ([AR-0060](../../tickets/done/AR-0060-static-site-deploy.md)). The check after the first deploy (2026-12-28) showed:
- the rewrite carries POST bodies and the refresh cookie: sign-in works and survives a reload;
- but it adds three more `X-Forwarded-For` entries: requests through the site reach the API with **6**, requests straight to the API with **3**.

The API trusts 3 hops ([0114](0114-trust-proxy-hops-on-render.md)). Through the site, `req.ip` is then one of Render's proxies, so every player shares one rate-limit key and one player's failed sign-ins lock out everyone. Trusting 6 would let anyone calling the API's address directly put any IP they like in the header.

## Decision
- **The API service also serves the built web app**, 0091's fallback. The game has one address on Render, the API service's (`https://astral-reach-api.onrender.com` until a domain is bought); the static site is removed.
- **The API serves the app only when `WEB_APP_DIR` names the built app** (`apps/web/dist` on Render). Locally the Vite dev server still serves the app and forwards `/api`, as in 0091.
- **Paths:** `/api/*`, `/health` and `/ready` always belong to the API. Real files are served as they are. Hashed files under `/assets/` are cached for a year; every other page, and the app fallback (`index.html` for any other `GET`), is revalidated on each load. A missing file under `/assets/` is a 404, not the app.
- **Headers:** the API's security headers apply to pages too, with a content security policy that lets the app's own scripts, styles and API calls run and still forbids framing.
- **`TRUST_PROXY_HOPS` stays 3:** every public request now crosses Render's proxies once.
- `WEB_ORIGIN` is the API service's own address, set in `render.yaml`.

## Alternatives considered
- **Keep the static site and trust 6 hops:** direct callers could choose their own IP and dodge every per-IP limit.
- **Keep the static site and key limits on a Render-specific header:** relies on undocumented behavior (0114 rejected the same idea).
- **Buy a domain and put both behind it:** 0091 defers the cost, and Render would still need one path for both.

## Consequences
- One Render service builds both apps; a change to either redeploys it.
- The web app loses the static site's CDN; the API serves a few small files per visit, well within one instance's capacity.
- A free-tier sleep now delays the first page load as well as the first API call, until E37 moves to a paid instance.
- If a domain or CDN is added later, the forwarded-entry count is measured again (0114).
