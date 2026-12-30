# AR-0218 — Governors and policies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0210](AR-0210-holdings-and-hold-strength.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md), [0045](../lore/decisions/0045-ship-to-civilization.md), [0069](../lore/decisions/0069-structures-and-colony-building.md) |
| Branch | `feat-ar-0218-governors-and-policies` |
| PR | |

## Context

Holdings beyond the home world need governors; policies arrive at milestone 8.

## Requirements

1. Governors per holding (seeded, traits); departments at reduced strength without one.
2. Policies from milestone 8; standing orders per holding.
3. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Governors and policies apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
