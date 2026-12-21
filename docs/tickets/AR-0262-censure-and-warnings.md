# AR-0262 — Reprimand, Warning and Censure

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0259](AR-0259-ari-stance-and-pledge.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md), [0028](../lore/decisions/0028-factions-and-unified-favor.md) |
| Branch | `feat-ar-0262-censure-and-warnings` |
| PR | |

## Context

Defection by drift comes with clear warnings.

## Requirements

1. Reprimand and Warning thresholds; Censure at Hated with a Final Notice; amends close it.
2. Offline safeguard: no defection until the Final Notice is seen plus 1 real day.
3. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Censure never ends unseen.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
