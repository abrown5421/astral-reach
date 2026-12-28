# 0091 — No custom domain yet: one site through a same-origin route

Status: Accepted, amended by [0117](0117-api-serves-the-web-app.md) (the fallback is taken: the API serves the web app)
Date: 2026-12-21
Area: Technical
Amends: [0053](0053-in-house-auth-and-age-limit.md) (the custom domain is no longer required)
Related: [0031](0031-hosting.md), [0051](0051-dev-workflow-and-testing.md)

## Context
[0053](0053-in-house-auth-and-age-limit.md) sends the refresh token as an httpOnly, Secure, SameSite cookie, and said a custom domain was required: browsers block cookies between two different `onrender.com` addresses, because each counts as its own site. The developer isn't buying a domain yet. For now the game is a personal and portfolio project, run locally and on Render's default addresses; a launch, and a domain, may come later.

## Decision
- **No custom domain for now.** Work targets local instances and Render's default addresses.
- **The browser talks to one site.** The web app calls the API at a relative path, `/api`, on its own address:
  - **Locally,** the Vite dev server forwards `/api` to the local API (built into Vite's config; no new dependency).
  - **On Render,** the static site's rewrite rules forward `/api/*` to the API service. If Render's rewrites can't carry this (confirm when the ticket starts), the fallback is for the API service to also serve the built web app, so both share one address.
- The refresh cookie is then first-party: host-only, `Secure` (on HTTPS), `SameSite=Strict`, `httpOnly`, and limited to the auth path.
- Everything else in 0053 stands.
- **If a domain is bought later** (for example `astral-reach.com`), the same setup works unchanged on it; moving to `app.` and `api.` subdomains would be optional.

## Alternatives considered
- **Buy a domain now:** a small yearly cost for a project that may never launch publicly.
- **Keep the refresh token outside a cookie** (for example in browser storage): exposes it to page scripts, weaker than 0053's design.
- **Two addresses with cross-site cookies:** blocked by browsers between `onrender.com` addresses.

## Consequences
- The API is mounted under `/api`.
- E03's custom domain ticket becomes a same-origin routing ticket; E05's static site deploy carries the rewrite rule.
- The CORS rules from E02 stay as a safeguard, but normal traffic is same-origin.
