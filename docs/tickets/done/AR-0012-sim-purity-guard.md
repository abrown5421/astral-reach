# AR-0012 — Sim purity guard

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | S |
| Depends on | none |
| Canon | [0075](../../lore/decisions/0075-nx-monorepo.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 1 and 5 |
| Branch | `chore-ar-0012-sim-purity-guard` |
| PR | [#14](https://github.com/abrown5421/astral-reach/pull/14) |

## Context

The sim must never read the clock, use `Math.random`, or touch Node or browser APIs. Module-boundary lint (set up in the scaffold) stops imports from other workspaces; this ticket stops the rest.

## Requirements

1. Add ESLint rules scoped to `packages/sim` banning `Date.now`, `new Date()`, `performance.now`, `Math.random`, `crypto`, `process`, `window`, `document`, `globalThis` access to Node or browser APIs, timers (`setTimeout`, `setInterval`) and imports other than Zod and relative paths.
2. Add a test fixture (a file outside the build, or a lint test) showing that each banned use is reported.
3. Document the rules and the reason in `packages/sim`'s README.

## Acceptance criteria

- [x] Each banned use in the fixture produces a lint error.
- [x] Lint passes on the real `packages/sim` code.
- [x] CI runs the rules (through the existing lint target).

## Test plan

**Automated:**
- A lint test over the fixture.

**Manual:**
- Add `Date.now()` to a sim file locally and confirm lint fails.

## Out of scope

- Module-boundary rules between workspaces (part of the scaffold).

## Notes

Dev clock offsets happen in the API, which passes `now` in; the sim never knows it's being offset.
