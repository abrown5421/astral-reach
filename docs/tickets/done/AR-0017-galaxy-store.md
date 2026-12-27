# AR-0017 — Galaxy store

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0015](AR-0015-mongodb-layer.md), [AR-0005](AR-0005-versioned-documents-and-migrations.md), [AR-0007](AR-0007-galaxy-state-model.md) |
| Canon | [0031](../../lore/decisions/0031-hosting.md), [0004](../../lore/decisions/0004-seeded-generation.md), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 6, 9, 11 |
| Branch | `feat-ar-0017-galaxy-store` |
| PR | [#20](https://github.com/abrown5421/astral-reach/pull/20) |

## Context

One galaxy is one unit of data. Two requests can advance the same galaxy at once, so saves use optimistic concurrency on the state version.

## Requirements

1. A `galaxies` collection storing `GalaxyState` (AR-0007), validated by its schema.
2. `loadGalaxy(id)`: reads, migrates older versions on read (AR-0005) and returns the state, or a typed not-found error.
3. `saveGalaxy(state, expectedVersion)`: writes only if the stored state version equals `expectedVersion`, incrementing it; otherwise returns a typed **conflict** error.
4. `createGalaxy(state)` for E09 and tests.
5. Migrated documents are saved in their new format on the next successful save.
6. The generator version stored with the galaxy is never changed by a save.
7. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Load, save and create work and are validated.
- [x] A save with a stale version returns a conflict and changes nothing.
- [x] Two concurrent saves from the same version: exactly one succeeds.
- [x] An old-format document loads migrated.

## Test plan

**Automated:**
- API tests for load, save, conflict (including a real concurrent race), migration on read and not found.

**Manual:**
- None beyond tests; endpoints arrive in AR-0020.

## Out of scope

- Splitting large data (chat, battle logs) into other collections (their epics).

## Notes

If galaxy documents grow toward MongoDB's 16 MB limit, split storage gets its own decision; watch document size in tests with large scenarios.
