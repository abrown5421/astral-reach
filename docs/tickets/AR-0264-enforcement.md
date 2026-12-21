# AR-0264 — Enforcement Pressure and battalions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0263](AR-0263-defection.md), [AR-0189](AR-0189-engagements.md), [AR-0261](AR-0261-ari-stations.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0264-enforcement` |
| PR | |

## Context

A.R.I. sends Enforcement Battalions sized to the defector.

## Requirements

1. Enforcement Pressure: jumps, provocations, decay; times milestone sets battalion frequency and strength.
2. Battalions travel from the nearest Station under normal rules; strike outer holdings, ships and Routes, never the home world; capped by floors; offline losses capped.
3. Defeating them yields salvage and favor with Enclaves that hate A.R.I.
4. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Battalions never strike the home world.
- [ ] Floors hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
