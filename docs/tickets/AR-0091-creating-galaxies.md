# AR-0091 — Creating galaxies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0017](done/AR-0017-galaxy-store.md), [AR-0079](done/AR-0079-generator-version-1.md), [AR-0090](done/AR-0090-life-invariants-and-generator-v1.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0007](../lore/decisions/0007-galaxy-capacity.md), [0096](../lore/decisions/0096-lifecycle-details.md) (Y3), [galaxy lifecycle](../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0091-creating-galaxies` |
| PR | |

## Context

The server creates a galaxy when a player begins an expedition and none is enrolling. Seeds are hidden; each galaxy has a generated name.

## Requirements

1. `createGalaxy(now)` in the API: a seed from Node's secure random source (randomness for new seeds is allowed in the API; the sim never generates seeds), the current generator and template versions (pinned), the generated name (AR-0075), status **enrolling**, and the enrollment window end (Q117).
2. Race safety: a unique index ensures at most one galaxy is in the "creating or enrolling by default" slot; when two requests race, one creates and the other joins it (Y3).
3. Seeds never appear in any player-facing response or log at info level.
4. A galaxy summary record (ID, name, status, Commander count, window end) that can be listed cheaply without loading the whole galaxy document.
5. Numbers are provisional entries in the tuning module tagged **Q117** (AR-0004).

## Acceptance criteria

- [ ] A new galaxy has a hidden seed, pinned versions, a name and an enrollment window.
- [ ] Concurrent creation attempts produce exactly one galaxy.
- [ ] No response exposes the seed.

## Test plan

**Automated:**
- API tests including a creation race.

**Manual:**
- Postman (dev): begin an expedition on an empty local database and inspect the galaxy with the dev tools.

## Out of scope

- Joining (AR-0093).

## Notes

The summary record can be a small separate collection kept in step on each save, or a projection; choose the simplest that stays consistent.
