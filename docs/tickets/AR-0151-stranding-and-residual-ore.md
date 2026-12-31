# AR-0151 — Stranding and residual ore

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0150](done/AR-0150-jumps.md), [AR-0074](done/AR-0074-deposits.md) |
| Canon | [0022](../lore/decisions/0022-stranding-recovery.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0016](../lore/decisions/0016-nutrillium-and-travel.md) |
| Branch | `feat-ar-0151-stranding-and-residual-ore` |
| PR | |

## Context

Reckless players can get stranded but always have a costly way back.

## Requirements

1. A stranded check: not enough NT-9 for the shortest jump out.
2. Every system's residual ore is enough, through the crude A.R.I. protocol, for one 0.5 kg jump; it regrows to its floor in about 1–2 real days (0062 92d).
3. A stranded event listing the ways out: residual ore (always) and distress beacons (hook to E31).
4. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Every generated system supports one short jump from residual ore.
- [ ] Residual ore regrows to its floor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
