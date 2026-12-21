# AR-0265 — Station sieges

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0264](AR-0264-enforcement.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md) |
| Branch | `feat-ar-0265-station-sieges` |
| PR | |

## Context

A defector can besiege a Station and disable it for a time.

## Requirements

1. Siege battles against Stations; a disabled Station gives a regional reprieve; A.R.I. always restores it.
2. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Stations restore after their downtime.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
