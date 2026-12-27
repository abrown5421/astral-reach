# AR-0020 — Command path

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | L |
| Depends on | [AR-0014](AR-0014-server-clock.md), [AR-0017](AR-0017-galaxy-store.md), [AR-0018](AR-0018-error-format-and-logging.md), [AR-0019](AR-0019-commander-views.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0006](../../lore/decisions/0006-tech-stack.md), [0002](../../lore/decisions/0002-time-model.md), [0031](../../lore/decisions/0031-hosting.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 2, 3, 4, 7, 11 |
| Branch | `feat-ar-0020-command-path` |
| PR | [#22](https://github.com/abrown5421/astral-reach/pull/22) |

## Context

The one request path: web → API (validate) → load → `advanceTo(serverNow)` → apply the command → save → respond. Every game action goes through it.

## Requirements

1. `POST /galaxies/:id/commands` accepts a command, validated by the sim's command schema; invalid input is a 400.
2. Load the galaxy, call `advanceTo(serverNow())`, then `applyCommand` with the acting Commander and a seeded RNG stream for the command.
3. Save with the loaded state version. On conflict, start again from loading, up to a small number of attempts (engine setting in the tuning module), then return 409.
4. Respond with the acting Commander's view (AR-0019) and their filtered events, or the typed rejection (422) with the state unchanged.
5. **Acting Commander before auth (local and test only):** read the Commander ID from a dev header. In `staging` and `production` the header is refused; E03 replaces it with JWT checks.
6. The galaxy must contain the acting Commander, or the request is a 403.
7. Log the command type, galaxy, Commander, outcome and timing (never the full state).
8. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] A valid test command changes state, saves it, and returns the view and events.
- [x] A rejected command returns 422 and saves nothing.
- [x] Concurrent commands on the same galaxy both succeed when they don't conflict in meaning, through retries, and the final state reflects both in order.
- [x] Timers due before the command resolve before it applies.
- [x] The dev header is refused outside local and test.

## Test plan

**Automated:**
- API tests for success, validation, rejection, retries under a real concurrent race, timer resolution before commands, and the dev header guard.

**Manual:**
- Postman: send the test command to a local galaxy created by a test helper, then send an invalid one.

## Out of scope

- Real game commands (later epics).
- JWT auth (E03).

## Notes

RNG stream for a command: derived from the galaxy seed, the command's sequence number and its type (AR-0002 named streams), so a retried command gets the same randomness.

**Test command (decided while implementing, 2026-12-22):** real game commands don't exist yet, so `packages/sim` gains a small dev system (`dev/`): `dev-note` (adds a private note; a duplicate is a rule rejection), `dev-schedule` (a timer that adds a note when it fires) and a `devNotes` view part. It's test scaffolding, not game design, and the API registers it only in `local` and `test`. `npm run dev:galaxy` creates the local galaxy for the Postman walk until E04's scenarios replace it.
