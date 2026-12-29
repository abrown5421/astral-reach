# AR-0091 — Creating galaxies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0017](AR-0017-galaxy-store.md), [AR-0079](AR-0079-generator-version-1.md), [AR-0090](AR-0090-life-invariants-and-generator-v1.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0007](../../lore/decisions/0007-galaxy-capacity.md), [0096](../../lore/decisions/0096-lifecycle-details.md) (Y3), [galaxy lifecycle](../../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0091-creating-galaxies` |
| PR | [#145](https://github.com/abrown5421/astral-reach/pull/145) |

## Context

The server creates a galaxy when a player begins an expedition and none is enrolling. Seeds are hidden; each galaxy has a generated name.

## Requirements

1. `createGalaxy(now)` in the API: a seed from Node's secure random source (randomness for new seeds is allowed in the API; the sim never generates seeds), the current generator and template versions (pinned), the generated name (AR-0075), status **enrolling**, and the enrollment window end (Q117).
2. Race safety: a unique index ensures at most one galaxy is in the "creating or enrolling by default" slot; when two requests race, one creates and the other joins it (Y3).
3. Seeds never appear in any player-facing response or log at info level.
4. A galaxy summary record (ID, name, status, Commander count, window end) that can be listed cheaply without loading the whole galaxy document.
5. Numbers are provisional entries in the tuning module tagged **Q117** (AR-0004).

## Acceptance criteria

- [x] A new galaxy has a hidden seed, pinned versions, a name and an enrollment window.
- [x] Concurrent creation attempts produce exactly one galaxy.
- [x] No response exposes the seed.

## Test plan

**Automated:**
- API tests including a creation race.

**Manual:**
- Postman (dev): begin an expedition on an empty local database and inspect the galaxy with the dev tools.

## Out of scope

- Joining (AR-0093).

## Notes

The summary record can be a small separate collection kept in step on each save, or a projection; choose the simplest that stays consistent.

Built with: Built with: the galaxy document is now version 4 with an `enrollment` (enrolling or closed, the window end, when it closed); older galaxies (dev galaxies, scenarios) migrate as closed since their start, and `createGalaxyState` makes closed galaxies by default. `createEnrollingGalaxy` (sim) opens one for `tuning.lifecycle.enrollmentWindow` (3 real weeks, Q117). `createGalaxy` (API, `game/galaxy-lifecycle.ts`) draws the seed from Node's `crypto.randomBytes` and a separate random galaxy ID: before this the ID was the seed in hex, so any response with the ID would have shown the seed. Dev galaxies and scenarios keep seed-derived IDs. A unique partial index `one_enrolling_galaxy` allows one enrolling galaxy; a creator that loses the race gets the winner's galaxy (12-way race test; a mutation making the index non-unique fails 4 tests). The info log `galaxy-created` has no seed (tested). Summaries come from a projection (`GalaxyStore.summaries`, `findFields` on typed collections): ID, template name, status, Commander count, start and window end, never the seed (`GalaxySummarySchema` in the contract). The dev galaxy list now shows status and window end. Walk: 10 concurrent creations on the local database gave one galaxy ("Morenne Veil", enrolling, window ends in 21 days), no seed in the logs, and an ID unrelated to the seed; the Postman Dev tools Scenarios and Dev state folders passed, with older galaxies listed as closed.
