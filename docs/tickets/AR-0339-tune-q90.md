# AR-0339 — Tune Q90

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E36 Tuning |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0194](AR-0194-combat-tests-and-scenarios.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0089](../lore/decisions/0089-forces-and-battle-log.md), [0090](../lore/decisions/0090-ticket-writing-process.md), [open questions](../lore/open-questions.md) |
| Branch | `chore-ar-0339-tune-q90` |
| PR | |

## Context

Q90 holds provisional numbers in the tuning module. Playtesting settles them.

## Requirements

1. Playtest the values tagged Q90 using scenarios and the dev clock.
2. Update the tuning module.
3. Record the settled values in a decision record resolving Q90, and move Q90 to Resolved.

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
