# AR-0123 — Factions over time

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0121](done/AR-0121-internal-factions.md), [AR-0124](done/AR-0124-atrocities.md) |
| Canon | [0079](../lore/decisions/0079-internal-factions.md) (63e, 63f), [0099](../lore/decisions/0099-favor-numbers.md) (F5), [0065](../lore/decisions/0065-the-home-world.md) |
| Branch | `feat-ar-0123-factions-over-time` |
| PR | |

## Context

Prosperity raises everyone; conquered peoples integrate; loyalists go underground after defection.

## Requirements

1. **Prosperity:** +1 favor per game year with every internal faction while needs are met at 80% or more (needs provider from E20 and E21).
2. **Integration:** a conquered people merges into the regular factions after 30 game years at Friendly or better, with an event.
3. **Underground:** after defection, the Loyalists become an underground that shrinks by 3% of its share per game year and keeps sabotage risk. Win over: 14 game years at Friendly or better ends it peacefully. **Suppress:** a policy that halts sabotage and is recorded as tyrannical conduct (hook to E23).
4. **Purge** (only after defection; explicit confirmation after a clear warning): every faction drops one tier (capped), the Remembrance's rest point −15 and the Colonists' −10 for 90 game years, the Guard +3; it is an Atrocity (AR-0124); population falls by the loyalists' share but never below the protected floor (0065); an A.R.I. enforcement surge hook (E26); sabotage ends for good.
5. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Prosperity, integration and the underground behave as specified over long gaps.
- [ ] A purge respects the one-tier cap and the protected floor.
- [ ] A purge before defection is rejected.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Defection (E26).
- Conduct (E23).

## Notes

The purge must read as a grave choice: confirmation text spells out every cost.
