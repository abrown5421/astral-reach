# AR-0340 — Tune Q91

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E36 Tuning |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0162](done/AR-0162-materials-tests-and-scenario.md) |
| Canon | [0060](../lore/decisions/0060-refining.md), [0090](../lore/decisions/0090-ticket-writing-process.md), [open questions](../lore/open-questions.md) |
| Branch | `chore-ar-0340-tune-q91` |
| PR | |

## Context

Q91 holds provisional numbers in the tuning module. Playtesting settles them.

## Requirements

1. Playtest the values tagged Q91 using scenarios and the dev clock.
2. Update the tuning module.
3. Record the settled values in a decision record resolving Q91, and move Q91 to Resolved.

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
