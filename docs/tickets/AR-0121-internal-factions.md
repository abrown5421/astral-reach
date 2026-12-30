# AR-0121 — Internal factions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0118](done/AR-0118-favor-core.md), [AR-0104](done/AR-0104-duration-formula.md) |
| Canon | [0079](../lore/decisions/0079-internal-factions.md), [0099](../lore/decisions/0099-favor-numbers.md) (F5), [factions and favor](../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0121-internal-factions` |
| PR | |

## Context

A Commander's people are internal factions, each with its own favor. Your people's favor is their influence-weighted average, and the only favor that can end the game.

## Requirements

1. The ten faction types from 0079 with glossary names; Crew and A.R.I. Loyalists exist from the start.
2. **Emergence hooks** (first wave woken, first research structure, first industrial jobs, first defense force, first trade, first death care structure, first holding outside the home system, each conquest), each with an announcement event. Colonists start at 55, conquered peoples at 20, others at 50.
3. **Influence:** 60% population share (from a provider; jobs and location arrive with E21) plus 40% role clout (Crew 20, Guard 15, Academy, Guilds, Exchange, Loyalists, Remembrance 10, Frontier 5, Colonists 5, conquered 0), shown as percentages.
4. **Combined favor:** the influence-weighted average, with its tier.
5. Each faction's wants and objections as data, so choices in other systems can name the factions they affect.
6. **Crew morale** = favor with the Crew, fed to the duration formula's morale factor (AR-0104).
7. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Factions appear on their triggers with events.
- [ ] Influence sums to 100%.
- [ ] Combined favor matches the weighted average.
- [ ] Morale reaches the duration formula.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Real population shares (E21).

## Notes

Only the combined total can end the game (0079 63d); keep that obvious in the code.
