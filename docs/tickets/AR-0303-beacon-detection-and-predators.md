# AR-0303 — Beacon detection and predators

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E31 Distress beacons |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0301](AR-0301-beacon-range-and-broadcast.md), [AR-0189](AR-0189-engagements.md) |
| Canon | [0086](../lore/decisions/0086-distress-beacons.md), [0080](../lore/decisions/0080-the-line-of-defection.md) |
| Branch | `feat-ar-0303-beacon-detection-and-predators` |
| PR | |

## Context

A beacon reveals its sender; predators may come.

## Requirements

1. Hearing is Detection; predator response odds; a defector's beacon near a Station draws A.R.I.
2. Numbers are provisional entries in the tuning module tagged **Q112** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Detection and responses apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
