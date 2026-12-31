# AR-0225 — Probes and the Route puzzle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0224](AR-0224-current-landscape.md), [AR-0137](done/AR-0137-artifact-framework.md), [AR-0150](done/AR-0150-jumps.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md), [0067](../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0225-probes-and-route-puzzle` |
| PR | |

## Context

Probes and test runs reveal currents; good paths become Routes.

## Requirements

1. Probe tasks return readouts along a leg (Echo boost cheapens them).
2. Waypoint plotting with a dry-run projection of NT-9 cost, time and risk.
3. Save as a **Route** artifact; Routes apply to all jumps including the flagship's; in-system gravity assists.
4. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Routes lower costs within the bounds.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
