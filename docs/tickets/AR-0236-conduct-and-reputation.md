# AR-0236 — Conduct and Reputation

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0118](done/AR-0118-favor-core.md), [AR-0124](done/AR-0124-atrocities.md) |
| Canon | [0081](../lore/decisions/0081-commander-style.md) |
| Branch | `feat-ar-0236-conduct-and-reputation` |
| PR | |

## Context

How a Commander rules is tracked in five bands with modest effects, and it's public.

## Requirements

1. Conduct bands (Diplomatic, Transactional, Pragmatic, Authoritarian, Tyrannical); act weights and drift; band effects.
2. Pursuit label from where effort goes.
3. Reputation shown on contact: band, pursuit, Pledged or Defector.
4. Succession moves Conduct toward the chosen successor.
5. Numbers are provisional entries in the tuning module tagged **Q107** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Acts move Conduct.
- [ ] Reputation is visible on contact.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
