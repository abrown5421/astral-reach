# AR-0097 — Neglect decay engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0096](AR-0096-activity-tracking.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0010](../../lore/decisions/0010-permanent-galaxies-neglect-decay.md), [0011](../../lore/decisions/0011-home-world-and-hold-strength.md), [0096](../../lore/decisions/0096-lifecycle-details.md) (Y5), [galaxy lifecycle](../../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0097-neglect-decay-engine` |
| PR | [#151](https://github.com/abrown5421/astral-reach/pull/151) |

## Context

A civilization's reach must be kept up. After a grace period without activity, holdings are lost from the outside in; the home world never is.

## Requirements

1. Compute decay lazily during `advanceTo`: once a Commander's last activity is older than the grace period, schedule **decay steps** at the decay pace (Q117), each as an ordinary timer.
2. Each step calls a **lose-weakest-holding hook**: E21 implements it (lowest hold strength first; the lost holding becomes a derelict). Until then the hook does nothing.
3. **The home world is never lost.**
4. A new command (activity) cancels pending decay steps; already-lost holdings stay lost.
5. Ownerless Commanders decay the same way.
6. Absent civilizations keep running: their other timers and standing orders continue (0010).
7. Decay emits events for the owner's "while you were away" report.
8. Numbers are provisional entries in the tuning module tagged **Q117** (AR-0004).

## Acceptance criteria

- [x] No decay inside the grace period.
- [x] Steps occur at the set pace afterward, computed the same in one big advance or many small ones.
- [x] Activity cancels pending steps.
- [x] The hook is never asked to remove the home world.

## Test plan

**Automated:**
- Sim tests with a stand-in hook across gaps of days and weeks, using the catch-up harness (AR-0011).

**Manual:**
- None until holdings exist; covered by tests.

## Out of scope

- Losing holdings and creating derelicts (E21).

## Notes

Tune so a week away costs some outer frontier and never core progress (0010's login-pressure warning).

Built with: Built with: a new sim module `neglect/`. Each Commander has one `neglect-decay` timer (owner = the Commander), started by a new starting part (`NEGLECT_WATCH_PART`) for the end of the grace period. When it resolves it reads the Commander's last activity: active within the grace period → it reschedules for the end of the new grace period (this is how activity cancels pending steps; lost holdings stay lost); otherwise the engine picks the weakest holding that isn't the home world (lowest hold strength, then ID) and asks the hook to lose it, emits a `neglect-decay` event (owner-visible, for AR-0098) and schedules the next step one decay pace later. With nothing left to lose the chain stops, so long-empty galaxies don't pile up idle steps; `recordActivity` restarts it, and E21 should call `ensureNeglectWatch` when an absent Commander gains a holding. The hook (`NeglectHook`: `holdingsOf`, `lose`) is `NO_HOLDINGS` until E21; the engine, not the hook, guarantees the home world is never passed to `lose`. Ownerless Commanders decay the same way; other timers keep running. New Q117 tuning entry `neglectDecayPace` = 2 game years (about every 2 real days; a week away costs about two outer holdings). New `applyPlayerCommand` (command + activity + visit) is shared by the API command path and the scenario runner, so scenario commands count as activity as real ones do. Existing stored Commanders get their chain on their next command. Sim tests with a stand-in hook and the catch-up harness (single, hourly, daily and random stepping over 9 weeks); mutation checks on the home-world guard and the activity check both caught. Walk: Postman Dev tools → Scenarios, Galaxy → Activity and Galaxy → Expeditions passed on the local API; the dev galaxy's active Commander shows a decay check 3 days out.
