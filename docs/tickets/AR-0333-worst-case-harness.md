# AR-0333 — Worst-case harness

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E35 Solvability suite |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0042](done/AR-0042-scenario-format-and-runner.md), [AR-0011](done/AR-0011-catch-up-tests.md) |
| Canon | [0061](../lore/decisions/0061-no-unwinnable-states.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `test-ar-0333-worst-case-harness` |
| PR | |

## Context

Worst cases across systems need a harness that stacks bad outcomes.

## Requirements

1. A builder composing bad outcomes (low food, outbreak, raids, enforcement, favor dips, offline gaps) on scenarios.

## Acceptance criteria

- [ ] The harness composes outcomes.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
