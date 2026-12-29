# AR-0094 — Closing enrollment

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | S |
| Depends on | [AR-0093](AR-0093-begin-expedition.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0007](../../lore/decisions/0007-galaxy-capacity.md), [galaxy lifecycle](../../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0094-closing-enrollment` |
| PR | [#148](https://github.com/abrown5421/astral-reach/pull/148) |

## Context

A galaxy closes to newcomers for good when it's full or its window ends. Places are never refilled.

## Requirements

1. A galaxy's status is computed lazily: **closed** once it has 25 Commanders or the server time passes its window end; stored the next time it's saved.
2. Closed galaxies are skipped by Begin Expedition and refuse invite codes.
3. Commanders who leave (deletion, collapse, retirement) never free a place.
4. If the only enrolling galaxy closes, the next Begin Expedition creates a new one.

## Acceptance criteria

- [x] Galaxies close at 25 or at window end.
- [x] Freed places aren't reused.
- [x] A new galaxy is created when none is enrolling.

## Test plan

**Automated:**
- API tests with the test clock.

**Manual:**
- Postman (dev): skip past the window and try to join.

## Out of scope

- None.

## Notes

The count that matters is Commanders ever placed, not current active ones.

Built with: Built with: every galaxy save goes through `writeGalaxy`, which now runs `closeEnrollmentIfDue` (sim, from AR-0093) between `advanceTo` and the change. A galaxy at 25 Commanders, or past its window, is stored closed by its next save, dated at the window end (or when it filled). The read path closes it in the view it answers and stores that only when it saves for a timer anyway. `galaxySummary(fields, now)` shows a due galaxy as closed before any save. Commanders are never removed (ownerless ones keep their place), so the count is everyone ever placed, and freed places are never refilled. Begin Expedition stores the closure when it finds a galaxy due and opens a new one. Found and fixed: a default Commander ID could collide with a directly placed one (`commander-<n>`); `nextCommanderId` now skips taken IDs, and an unexpected `addCommander` rejection in Begin Expedition is an error instead of a silent retry. Closed galaxies refusing invite codes is AR-0095. API tests with the test clock cover: stored closed only on the next save, after the window; listed closed as soon as due; stays closed; a freed (ownerless) place not refilled; a new galaxy when the only enrolling one closes. Walk: the new Postman folder Galaxy → Enrollment closing (begin, skip 22 days on the dev clock, begin again into a new galaxy, old one listed closed, clock reset) and Galaxy → Expeditions passed against the local API.
