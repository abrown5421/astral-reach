# AR-0092 — The Commander and starting state

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0007](AR-0007-galaxy-state-model.md), [AR-0076](AR-0076-starting-regions.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md) (85c), [0045](../../lore/decisions/0045-ship-to-civilization.md), [0047](../../lore/decisions/0047-starting-inventory.md), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) (starting age), [glossary: Commander](../../lore/glossary.md) |
| Branch | `feat-ar-0092-commander-and-starting-state` |
| PR | [#146](https://github.com/abrown5421/astral-reach/pull/146) |

## Context

A Commander is a player's role in one galaxy. Their starting state (vessel, crew, inventory, departments and more) is defined by many later epics, so it's built from registered parts.

## Requirements

1. Extend `GalaxyState`'s Commander shape: ID, account link (or ownerless), starting region index, arrival system, created time, last activity time, last visit time, status.
2. A **starting-state registry** in the sim: each system registers a part that adds its initial state for a new Commander (for example E10 adds departments, E16 adds starting inventory). This ticket adds the registry and a minimal part.
3. `addCommander(state, { accountRef, regionIndex, now })`: a pure function that builds the Commander from all registered parts, using a Commander seed stream (AR-0002) so starting rolls (like NT amounts and the first Commander's age) are seeded.
4. Refuses a region that's already used.
5. Commander views (AR-0019) include the Commander's own basic info.

## Acceptance criteria

- [x] A new Commander has every registered part's state.
- [x] Starting rolls are deterministic per Commander seed.
- [x] A used region is refused.

## Test plan

**Automated:**
- Sim tests with stand-in parts.

**Manual:**
- None; covered by tests.

## Out of scope

- Real starting parts (their epics).

## Notes

Each starting part must also keep the arrival guarantees in mind (AR-0077); solvability tests in E35 check the combination.

Built with: Built with: galaxy document version 5. Commanders record `status` (active | ownerless), an optional `accountId`, an optional `start` (region index 1–25 and arrival system), and `lastActivityAt` and `lastVisitAt`. Version 4 Commanders migrate with their status taken from `ownerlessSince` and both times set to the galaxy's `advancedTo`. `mark-commander-ownerless` now sets the status and drops the account link. The starting-state registry (`commanders/`, `defineStartingParts`, `STARTING_PARTS` in `GameRules.startingParts`) always runs the minimal `commander-record` part first. `addCommander` runs through the shared handler runner, so the input is frozen and the result validated. It gives each part its own stream from the Commander's seed (`seeds.stream(galaxy, 'commander', id)`, then a child per part ID), so adding a part never shifts other parts' rolls. It refuses a used region, an account that already has a Commander there, or a repeated ID (CONFLICT), and reports `commander-joined`. Commander IDs default to `commander-<sequence>`. Dev galaxies, dev resets and scenarios now add Commanders through the parts too (`placeCommanders`, `addCommander`); tests use `placedCommander`. The view's `self` part gains `status` and `start`. Mutation checks: dropping the region guard or sharing one stream across parts each fail a test. Walk: the Postman Dev tools Scenarios, Dev state and Sign in as folders passed against the local API, and the old dev galaxy migrated on read, its view showing `status: active, start: null`.
