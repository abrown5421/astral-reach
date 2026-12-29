# AR-0100 — Lifecycle tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0094](done/AR-0094-closing-enrollment.md), [AR-0097](done/AR-0097-neglect-decay-engine.md) |
| Canon | [0007](../lore/decisions/0007-galaxy-capacity.md), [0010](../lore/decisions/0010-permanent-galaxies-neglect-decay.md), [0096](../lore/decisions/0096-lifecycle-details.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0100-lifecycle-tests` |
| PR | |

## Context

Lifecycle rules involve races and long gaps; they need focused tests.

## Requirements

1. Races: many simultaneous joins never exceed 25; simultaneous galaxy creation yields one galaxy.
2. Enrollment closing over time with the test clock.
3. Decay pace across absences of 1 day, 1 week and 4 weeks, with a stand-in holdings hook, matching the tuned targets.
4. Ownerless Commanders decay; returning players stop decay.
5. Add a scenario: a galaxy with two Commanders, one absent for a week.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the scenario library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load the scenario and read the absent Commander's report.

## Out of scope

- Holding loss details (E21).

## Notes

These tests protect rules that are hard to see in play; keep them fast.
