# AR-0342 — Tune Q95

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E36 Tuning |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0209](AR-0209-founding-tests-and-scenario.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md), [0090](../lore/decisions/0090-ticket-writing-process.md), [open questions](../lore/open-questions.md) |
| Branch | `chore-ar-0342-tune-q95` |
| PR | |

## Context

Q95 holds provisional numbers in the tuning module. Playtesting settles them.

## Requirements

1. Playtest the values tagged Q95 using scenarios and the dev clock.
2. Update the tuning module.
3. Record the settled values in a decision record resolving Q95, and move Q95 to Resolved.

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
