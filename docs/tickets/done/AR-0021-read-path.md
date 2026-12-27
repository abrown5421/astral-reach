# AR-0021 — Read path

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0020](AR-0020-command-path.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0031](../../lore/decisions/0031-hosting.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 4, 7, 11 |
| Branch | `feat-ar-0021-read-path` |
| PR | [#23](https://github.com/abrown5421/astral-reach/pull/23) |

## Context

Players spend most of their time looking. Reading a galaxy must show it advanced to now, without making reads fragile.

## Requirements

1. `GET /galaxies/:id/view` loads the galaxy, advances it to `serverNow()` in memory and returns the acting Commander's view.
2. If advancing resolved anything, try to save with the loaded version. On conflict, **skip the save** and still return the computed view: the other writer's state already contains the same deterministic results.
3. Acting Commander resolved the same way as AR-0020.
4. Return the time the view was computed for.
5. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] A read after timers end shows their results.
- [x] Reads with nothing to resolve don't write.
- [x] A read that resolved timers saves them; on conflict it skips the save and still returns 200.
- [x] Two simultaneous reads never return an error because of each other.

## Test plan

**Automated:**
- API tests for each case, including a concurrent read and command.

**Manual:**
- Postman: create a test galaxy with a short timer, wait or move the test clock, and read the view.

## Out of scope

- Caching views (only if needed later).

## Notes

Determinism makes skipping the save safe: AR-0011 proves the result doesn't depend on who resolved it.
