# AR-0205 — Colonial Charter and the tithe

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0202](AR-0202-founding.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md), [0080](../lore/decisions/0080-the-line-of-defection.md) |
| Branch | `feat-ar-0205-colonial-charter-and-tithe` |
| PR | |

## Context

A.R.I.'s Colonial Charter brings the Nutrillium tithe; paying earns favor, declining moves toward defection; it's reversible.

## Requirements

1. Charter offer at founding; the tithe rate; paying raises A.R.I. favor; declining slowly lowers it.
2. Stop paying any time at a cost; resume later.
3. The protected floor of population.
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tithe effects apply; stopping and resuming work.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
