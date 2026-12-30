# AR-0259 — A.R.I. stance and the Pledge

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0026](../lore/decisions/0026-ari-alignment-and-player-freedom.md), [0027](../lore/decisions/0027-ari-presence-and-defection.md), [0080](../lore/decisions/0080-the-line-of-defection.md), [0081](../lore/decisions/0081-commander-style.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0259-ari-stance-and-pledge` |
| PR | |

## Context

A.R.I. stance is A.R.I. favor plus Pledge or defection state.

## Requirements

1. Stance view; the Pledge with its rewards; Oathbreaker if a Pledged Commander defects.
2. A.R.I. can't cast out a loyal Commander (0101).
3. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Pledge and Oathbreaker states apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
