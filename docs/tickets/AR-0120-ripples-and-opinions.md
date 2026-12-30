# AR-0120 — Ripples and opinions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0029](../lore/decisions/0029-favor-system.md), [0034](../lore/decisions/0034-opinions-of-commanders.md), [0099](../lore/decisions/0099-favor-numbers.md) (F3, F5), [0033](../lore/decisions/0033-favor-holders-and-internal-factions.md) |
| Branch | `feat-ar-0120-ripples-and-opinions` |
| PR | |

## Context

Gaining favor with one holder shifts favor with its friends and enemies. Helping or harming another Commander ripples through Enclaves' opinions of them at half strength.

## Requirements

1. Opinions between holders, from −1 (enemy) to +1 (friend): seeded at generation for Enclaves and factions (E08), fixed for internal factions (the Guard and the Exchange, the Academy and the Remembrance, the A.R.I. Loyalists and the Crew, the Guilds and the Colonists pull against each other), and a hook for NPC opinion shifts (E27).
2. **One-hop ripples:** a change of Δ with holder A changes favor with each holder B that has met the Commander by Δ × 25% × opinion(B→A). Ripples don't chain.
3. **Through a Commander:** a chosen action that helps or harms Commander B changes favor with Enclaves by 12.5% × their favor-derived opinion of B. Only the acting Commander's chosen actions count (0034 64b).
4. A **preview** function: before an action toward a Commander, list how known Enclaves regard them (tier only, 64c).
5. Ripples inherit the source tag of the change that caused them.
6. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Ripples reach friends up and enemies down, one hop only.
- [ ] Ripples through a Commander are half strength.
- [ ] Actions by others never shift the acting Commander's favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Atrocity spread (AR-0124).

## Notes

Ripples are one of the most visible rules; log them with reasons so players can see why favor moved.
