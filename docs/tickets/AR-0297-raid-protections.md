# AR-0297 — Raid protections

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E30 Plunder and raids |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0294](AR-0294-raids.md), [AR-0295](AR-0295-conquest.md) |
| Canon | [0072](../lore/decisions/0072-plunder-and-raids.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0297-raid-protections` |
| PR | |

## Context

No raid farming; newer Commanders are protected; offline losses are capped.

## Requirements

1. Diminishing returns and cooldowns; the milestone-gap curve; daily offline loss cap.
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Caps hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
