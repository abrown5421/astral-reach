# AR-0228 — The Translocator

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0212](AR-0212-construction.md), [AR-0222](AR-0222-cargo-and-transfers.md), [AR-0113](done/AR-0113-unlock-registry.md), [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0228-translocator` |
| PR | |

## Context

A legendary device that moves goods and civilians instantly between a civilization's own holdings.

## Requirements

1. Buildable only with all three schematic pieces; one Core at the capital; Anchors at holdings.
2. Transfers of goods and civilians only (no forces, ships, soldiers or Commander) between own Core and Anchors; NT-9 per mass and distance.
3. Each Anchor consumes NT-6 as upkeep; unpaid upkeep takes it offline.
4. Anchors go offline while their holding is in battle and are lost with it; ownership is public and enters galaxy history.
5. Numbers are provisional entries in the tuning module tagged **Q97, Q119** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Restricted cargo is refused.
- [ ] Costs and upkeep apply.
- [ ] Anchors go offline in battle.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
