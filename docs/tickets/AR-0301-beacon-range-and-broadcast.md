# AR-0301 — Beacon range and broadcast

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E31 Distress beacons |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0113](done/AR-0113-unlock-registry.md), [AR-0240](AR-0240-traces-and-detection.md) |
| Canon | [0086](../lore/decisions/0086-distress-beacons.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0301-beacon-range-and-broadcast` |
| PR | |

## Context

Beacon range grows with milestones; the Commander picks the strength.

## Requirements

1. Beacon stages by milestone; broadcast strength choice; a Flash flare extends range.
2. Numbers are provisional entries in the tuning module tagged **Q112** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Range follows stage and boosts.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
