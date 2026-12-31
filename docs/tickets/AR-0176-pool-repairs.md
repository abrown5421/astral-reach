# AR-0176 — Coolant Loop and Radiation Shielding

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0174](AR-0174-diagnosis-and-repair-pool.md), [AR-0167](done/AR-0167-injuries.md) |
| Canon | [0088](../lore/decisions/0088-repair-pool.md) |
| Branch | `feat-ar-0176-pool-repairs` |
| PR | |

## Context

Two pool parts add volatiles and a risk-versus-speed choice.

## Requirements

1. Coolant Loop: harvest water ice and refine coolant; ammonia makes a faster blend; the scan puzzle can find a better deposit.
2. Radiation Shielding: choose the material (lead from galena, water ice, sintered regolith) and pace; A.R.I. Standard Shifts avoid injuries; faster paces risk injuries and use Medpacs.
3. Story beats: overheating logs; radiation records.
4. Numbers are provisional entries in the tuning module tagged **Q114** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Both parts complete by baseline and hands-on paths.
- [ ] Standard Shifts never injure.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
