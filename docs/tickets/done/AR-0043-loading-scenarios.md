# AR-0043 — Loading scenarios

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | M |
| Depends on | [AR-0040](AR-0040-dev-clock.md), [AR-0042](AR-0042-scenario-format-and-runner.md), [AR-0017](AR-0017-galaxy-store.md), [AR-0024](AR-0024-player-accounts.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, [CLAUDE.md](../../../CLAUDE.md) dev tools (browser walk) |
| Branch | `feat-ar-0043-loading-scenarios` |
| PR | [#44](https://github.com/abrown5421/astral-reach/pull/44) |

## Context

The browser walk starts by loading a scenario: the galaxy is rebuilt exactly and the developer can play it at once.

## Requirements

1. `GET /api/dev/scenarios`: lists the scenario files in the repo's `scenarios/` folder.
2. `POST /api/dev/scenarios/:name/load`: runs the scenario (AR-0042) with the current server time as its base, saves the galaxy as a new galaxy (or replaces the one loaded from the same scenario), and skips the dev clock forward by the scenario's total skipped time, so server time matches the scenario's end.
3. Creates a **dev account** for each scenario Commander (flagged as dev, with a predictable display name and no password) and links it to that Commander.
4. Responds with the galaxy ID and the dev accounts, for use with AR-0044.
5. Scenario files are read from disk at request time (no caching between requests).
6. Every route here sits under `/api/dev/` behind the dev tools guard (AR-0039).

## Acceptance criteria

- [x] Loading a scenario creates a galaxy matching the runner's state.
- [x] Dev accounts exist and own the right Commanders.
- [x] The clock matches the scenario's end time.
- [x] Loading twice replaces rather than piling up galaxies.

## Test plan

**Automated:**
- API tests with a test scenario.

**Manual:**
- Postman: list scenarios, load one, then sign in as one of its Commanders (AR-0044).

## Out of scope

- The debug panel screen (E05).

## Notes

Scenario start times are relative (AR-0042), so loading any scenario at any time works even though the dev clock only moves forward.

Built with: the load and list routes answer only this machine, like the dev sign-in routes ([0111](../../lore/decisions/0111-dev-sign-in-routes-loopback-only.md)), since loading makes accounts that sign in without a password. Where each galaxy came from is kept in a dev-only `dev_scenarios` collection, not in the galaxy document. Dev accounts are flagged `dev` on the account (also those `npm run dev:galaxy` makes); a failing scenario answers 422 naming the step.
