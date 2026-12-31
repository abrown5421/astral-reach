# AR-0164 — Food

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0163](done/AR-0163-starting-manifest.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0040](../lore/decisions/0040-food-medicine-logistics.md), [0047](../lore/decisions/0047-starting-inventory.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0164-food` |
| PR | |

## Context

The crew eats over time; food is a real running cost but never punishing early.

## Requirements

1. Food consumption per awake person (closed form between changes).
2. A rationing policy: stretches food at a cost in favor and output; always available.
3. Starvation deaths when food runs out, each costing favor (ambient source, so the offline floor applies, AR-0125).
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Consumption matches headcount.
- [ ] Starvation while offline never reaches collapse.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
