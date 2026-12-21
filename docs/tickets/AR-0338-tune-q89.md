# AR-0338 — Tune Q89

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E36 Tuning |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0200](AR-0200-derelict-tests-and-scenario.md) |
| Canon | [0058](../lore/decisions/0058-derelict-choice-consequences.md), [0090](../lore/decisions/0090-ticket-writing-process.md), [open questions](../lore/open-questions.md), [0103](../lore/decisions/0103-defaults-from-ticket-writing.md) |
| Branch | `chore-ar-0338-tune-q89` |
| PR | |

## Context

Q89 holds provisional numbers in the tuning module. Playtesting settles them.

## Requirements

1. Playtest the values tagged Q89 using scenarios and the dev clock.
2. Update the tuning module.
3. Record the settled values in a decision record resolving Q89, and move Q89 to Resolved.

## Acceptance criteria

- [ ] Values are updated and recorded.
- [ ] All tests still pass.

## Test plan

**Automated:**
- Existing tests pass with the new values.

**Manual:**
- Playtest notes in the PR.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
