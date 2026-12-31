# AR-0150 — Jumps

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0149](done/AR-0149-jump-drive-stages.md), [AR-0148](done/AR-0148-in-system-travel.md) |
| Canon | [0017](../lore/decisions/0017-travel-and-jump-drive.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0068](../lore/decisions/0068-logistics.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0150-jumps` |
| PR | |

## Context

A jump is a joint task: Telemetry plots, Engineering executes. It takes 1–3 real minutes; its cost is NT-9.

## Requirements

1. A `Jump` command to a known star within range: NT-9 from the jump table (Routes can lower it, E22).
2. Duration **1–3 real minutes** by distance (0101); the drive is busy meanwhile; `CancelJump` before it fires spends nothing.
3. A **jump preview**: NT-9 cost, NT-9 left after, and a clear warning when only residual ore would remain (stranding risk).
4. Arrival: the vessel moves to the destination system; knowledge gains the star and large planets (AR-0132).
5. A risk hook (Route risk, Anchor stabilizer) that is zero with A.R.I. Standard Navigation.
6. All damaged parts must be repaired before the first jump (no partial jumps).
7. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Jumps cost NT-9 and take 1–3 minutes.
- [ ] Cancel refunds fully before firing.
- [ ] The preview warns about stranding.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
