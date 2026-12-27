# AR-0061 — Debug panel screen

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0056](AR-0056-hud-frame.md), [AR-0040](AR-0040-dev-clock.md), [AR-0041](AR-0041-dev-actions.md), [AR-0043](AR-0043-loading-scenarios.md), [AR-0044](AR-0044-sign-in-as-dev-accounts.md), [AR-0045](AR-0045-dev-state-tools.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools |
| Branch | `feat-ar-0061-debug-panel-screen` |
| PR | [#68](https://github.com/abrown5421/astral-reach/pull/68) |

## Context

The debug panel: view state, skip time, load scenarios, switch Commanders, reset, and run dev actions, all from the browser.

## Requirements

1. A debug panel in the HUD, present only in dev builds: excluded from production bundles at build time, not just hidden.
2. Clock: current offset and game date; skip buttons (1 hour, 6 hours, 1 day, custom in game or real time).
3. Scenarios: list and load; after loading, offer to sign in as one of its Commanders.
4. "Sign in as": switch between a galaxy's dev accounts.
5. Raw state viewer: collapsible JSON of the galaxy state.
6. Reset the galaxy.
7. Dev actions: a list of registered dev actions with simple forms generated from their schemas.

## Acceptance criteria

- [x] Each tool works locally.
- [x] A production build contains none of the panel's code (checked in CI by searching the build output).

## Test plan

**Automated:**
- Component tests for the panel; a CI check on the production bundle.

**Manual:**
- Browser walk: load `fresh-start`, sign in as its Commander, skip 6 hours, view raw state, reset.

## Out of scope

- Specific dev actions (their epics).

## Notes

This is where browser walks start, so keep it fast to reach (a keyboard shortcut).

Built with: a lazy, dev-only `DebugPanel` (backquote or the corner button) in `apps/web/src/debug/`, with its RTK Query endpoints for the `/api/dev` routes; action forms built from each dev action's schema through the new sim helper `actionJsonSchema` (`z.toJSONSchema`); dev accounts remembered per galaxy in the browser; and `tools/check-web-bundle.mjs`, which the web build runs on its output. Walked in headless Edge: load `fresh-start`, sign in as its Commander, skip 6 hours, run `add-dev-note`, view the raw state, reset; no console errors.
