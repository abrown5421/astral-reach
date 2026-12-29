# AR-0097 — Neglect decay engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0096](done/AR-0096-activity-tracking.md), [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0010](../lore/decisions/0010-permanent-galaxies-neglect-decay.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0096](../lore/decisions/0096-lifecycle-details.md) (Y5), [galaxy lifecycle](../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0097-neglect-decay-engine` |
| PR | |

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

- [ ] No decay inside the grace period.
- [ ] Steps occur at the set pace afterward, computed the same in one big advance or many small ones.
- [ ] Activity cancels pending steps.
- [ ] The hook is never asked to remove the home world.

## Test plan

**Automated:**
- Sim tests with a stand-in hook across gaps of days and weeks, using the catch-up harness (AR-0011).

**Manual:**
- None until holdings exist; covered by tests.

## Out of scope

- Losing holdings and creating derelicts (E21).

## Notes

Tune so a week away costs some outer frontier and never core progress (0010's login-pressure warning).
