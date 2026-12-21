# AR-0185 — Static defenses

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0181](AR-0181-forces-model.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md) |
| Branch | `feat-ar-0185-static-defenses` |
| PR | |

## Context

Holdings, stations and derelicts defend themselves.

## Requirements

1. Static defense types per 0089 90d, built as structures (E21) or seeded at sites.
2. They join battles at their location.
3. Hold strength feeds their effectiveness (AR-0211).
4. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Defenses join battles at their location.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
