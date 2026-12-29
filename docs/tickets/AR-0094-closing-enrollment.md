# AR-0094 — Closing enrollment

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0093](done/AR-0093-begin-expedition.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0007](../lore/decisions/0007-galaxy-capacity.md), [galaxy lifecycle](../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0094-closing-enrollment` |
| PR | |

## Context

A galaxy closes to newcomers for good when it's full or its window ends. Places are never refilled.

## Requirements

1. A galaxy's status is computed lazily: **closed** once it has 25 Commanders or the server time passes its window end; stored the next time it's saved.
2. Closed galaxies are skipped by Begin Expedition and refuse invite codes.
3. Commanders who leave (deletion, collapse, retirement) never free a place.
4. If the only enrolling galaxy closes, the next Begin Expedition creates a new one.

## Acceptance criteria

- [ ] Galaxies close at 25 or at window end.
- [ ] Freed places aren't reused.
- [ ] A new galaxy is created when none is enrolling.

## Test plan

**Automated:**
- API tests with the test clock.

**Manual:**
- Postman (dev): skip past the window and try to join.

## Out of scope

- None.

## Notes

The count that matters is Commanders ever placed, not current active ones.
