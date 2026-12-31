# AR-0165 — Cryostasis and waking

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0164](done/AR-0164-food.md), [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0049](../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0065](../lore/decisions/0065-the-home-world.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0165-cryo-and-waking` |
| PR | |

## Context

NT-7 keeps passengers in cryo. When it runs out, they must be woken.

## Requirements

1. NT-7 consumption for passengers in cryo.
2. Waking in groups by command; standing orders never wake passengers food can't cover (0062 92e).
3. When NT-7 runs out, passengers wake in groups automatically.
4. Returning woken passengers to cryo when NT-7 allows.
5. Restless-cryo favor cost after founding (hook, E20).
6. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] NT-7 runs out on schedule.
- [ ] Standing orders never wake into starvation.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
