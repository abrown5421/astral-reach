# 0051 — Development workflow, dev tools, and testing

Status: Accepted, completed by [0076](0076-version-control-and-ticketing.md) (git flow and ticketing)
Date: 2026-12-12
Area: Technical
Related: [0002](0002-time-model.md), [0004](0004-seeded-generation.md), [0006](0006-tech-stack.md), [0031](0031-hosting.md)

## Context
The developer's usual flow: an agent implements a chunk of work, the developer runs the app locally and walks through it in a browser, then commits to GitHub, which deploys to Render on push. The question was how that works for a game with real-time timers, long play spans, and no "finished" saved game to test against. (The developer's git flow is still to come.)

## Decision

### The usual flow still works
Astral Reach is a web app, not an engine game. Run locally, browser walk, commit, deploy on push: unchanged. Local development uses its own MongoDB database; dev state is disposable.

### Dev-only tools (never in production)
1. **Dev clock.** The API passes "now" into the sim (architecture rule 1), so local and test builds may add a **time offset**: e.g. a "skip 6 hours" control. Production always uses real server time (shared-galaxy rule 1).
2. **Scenarios (save states).** Since state changes only through commands and generation is deterministic, any situation can be scripted as **seed + commands + time skips**, stored as JSON in the repo. A dev-only "load scenario" rebuilds it exactly. Scenarios cover the states worth testing: a fresh start, mid-repair, founding, several holdings, an outbreak, and so on.
3. **Debug panel** in dev builds: view raw state, skip time, grant materials, reveal the map, reset the galaxy.

All three are switched on by an environment flag and **disabled in production**; the API refuses dev endpoints there.

### Testing layers
1. **Sim tests (Vitest, `packages/sim`):** the bulk of testing. Rules, generation (seed regression), timers across large gaps. No server, no browser.
2. **API tests (Vitest):** request handling and persistence against a test database.
3. **Browser tests (Playwright):** a small set of end-to-end tests over key flows, usually starting from a scenario. Playwright is approved as a dev dependency.
4. **Browser walks:** manual, or agent-driven (Playwright or the Chrome extension) with step screenshots, typically: load a scenario → do the new thing → skip time → check the result.

### Deploying
- **Before launch:** deploy on push; production data can be wiped freely.
- **Once real players exist:**
  - **Staging:** a second Render service and a separate Atlas database. Changes go to staging before production.
  - **Migrations:** format changes ship with a migration (architecture rule 9).
  - **Generator pinning:** each galaxy records the **generator version it was created with** and keeps generating with it. Generator changes apply to new galaxies only (or ship with a deliberate migration). Otherwise a push could silently regenerate a live galaxy's planets under its players.

## Consequences
- Every generator change keeps the old version available as long as any galaxy uses it.
- Writing scenarios is part of building a feature.
- The developer's git flow will slot into this when coding starts.
