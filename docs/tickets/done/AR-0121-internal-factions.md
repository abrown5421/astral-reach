# AR-0121 — Internal factions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | L |
| Depends on | [AR-0118](AR-0118-favor-core.md), [AR-0104](AR-0104-duration-formula.md) |
| Canon | [0079](../../lore/decisions/0079-internal-factions.md), [0099](../../lore/decisions/0099-favor-numbers.md) (F5), [factions and favor](../../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0121-internal-factions` |
| PR | [#177](https://github.com/abrown5421/astral-reach/pull/177) |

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
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Factions appear on their triggers with events.
- [x] Influence sums to 100%.
- [x] Combined favor matches the weighted average.
- [x] Morale reaches the duration formula.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Real population shares (E21).

## Notes

Only the combined total can end the game (0079 63d); keep that obvious in the code.

Built with: Internal factions (`packages/sim/src/favor/factions.ts`, `combined.ts`):

- **Emergence:** `emergeFaction(state, commanderId, trigger, now)` is the hook later systems call: `first-wave-woken` (Colonists, 55), `first-research-structure` (Academy), `first-industrial-jobs` (Guilds), `first-defense-force` (Guard), `first-trade` (Exchange), `first-death-care-structure` (Remembrance), `first-outside-holding` (Frontier), all at 50, and `conquest` (a new `conquered-N` at 20 each time). It raises `faction-emerged` and, if the new faction moves the combined tier, `combined-favor-tier-changed`. A faction forms once.
- **Influence:** `influenceWeights(holders, population)` is 60% population share + 40% role clout (`favor.influenceShares`, settled 0099). Population comes from `FAVOR_POPULATION_SOURCES`, empty until E21; without people the population part follows clout, so influence is clout alone for now (conquered peoples have 0% until then). `factionInfluence` and `peopleFavor` use it; the favor view shows each faction's influence as a percentage.
- **Wants and objections:** `FACTION_PROFILES` and `FACTION_CONCERNS` (0079 63b), with `factionsConcernedWith(concern)` for systems that name the factions a choice affects.
- **Crew morale:** `moraleFactor(favor with the Crew)`: 1 at 50, the fast bound (0.8) at 100, the slow bound (1.25) at 0, in straight lines; `taskDuration` takes `now` to read it. Starting Crew favor 60 makes tasks 4% faster. Department tests that check exact times use the kit's `neutralMorale`.
- **Dev:** `emerge-dev-faction` fires a trigger (a repeat is CONFLICT); a Postman request covers it. The web shows "A new faction formed among your people: the Academy."

Walk: on the local API, `fresh-start`, the Colonists then the Guard then a conquest: influences 57.1/14.3/28.6%, then 40/10/20/30% with the combined tier falling to Neutral (event raised), then the conquered people at 20 with 0%. A repeat trigger was refused. The Postman Dev actions folder passed twice; the dev clock was reset.
