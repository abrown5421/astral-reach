# AR-0263 — Defection

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0262](AR-0262-censure-and-warnings.md), [AR-0123](done/AR-0123-factions-over-time.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md), [0027](../lore/decisions/0027-ari-presence-and-defection.md), [0099](../lore/decisions/0099-favor-numbers.md) |
| Branch | `feat-ar-0263-defection` |
| PR | |

## Context

Defection is permanent.

## Requirements

1. Declaration of Independence (explicit confirmation); Defining Acts (attacking A.R.I. forces or Stations, purging open loyalists); Censure expiry.
2. On defection: A.R.I. favor locked at Hated (0099), Loyalists go underground, Enforcement Pressure jumps.
3. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Defection is irreversible.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
