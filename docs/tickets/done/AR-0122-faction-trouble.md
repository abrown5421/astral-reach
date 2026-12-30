# AR-0122 — Faction trouble

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0121](AR-0121-internal-factions.md) |
| Canon | [0079](../../lore/decisions/0079-internal-factions.md) (63d, 63g), [0099](../../lore/decisions/0099-favor-numbers.md) (F5) |
| Branch | `feat-ar-0122-faction-trouble` |
| PR | [#178](https://github.com/abrown5421/astral-reach/pull/178) |

## Context

A faction at low favor causes trouble in its own area long before the whole civilization is at risk.

## Requirements

1. Trouble modifiers by faction tier: Unfriendly 10%, Hostile 25%, Hated 40%, each in that faction's area (Guilds: industry output; Academy: research and puzzle readouts; Guard: defenses; Exchange: prices; Colonists: growth; Crew: task speed; Remembrance: morale; Frontier and conquered peoples: their holdings; Loyalists: sabotage and reports).
2. A query other systems call: `troubleModifier(state, area)`.
3. Severe events at Hated: mutiny risk (Crew), strikes (Guilds), desertion (Guard), uprising (conquered, Frontier), sabotage (Loyalists), protests (Remembrance), as seeded timers with tuned odds.
4. Offline caps: while the Commander is away, severe events can't fire more than once per faction per away period (0079 63g).
5. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Modifiers match each tier.
- [x] Severe events fire only at Hated.
- [x] The offline cap holds over a long absence.

## Test plan

**Automated:**
- Sim tests, including catch-up.

**Manual:**
- None; covered by tests.

## Out of scope

- What each affected system does with the modifier (their epics).

## Notes

Every modifier should show its faction and cause in the UI.

Built with: Faction trouble (`packages/sim/src/favor/trouble.ts`):

- **Modifiers:** `troubleModifier(state, commanderId, area, now)` gives the strongest trouble in an area (Unfriendly 0.1, Hostile 0.25, Hated 0.4; `favor.troubleByTier`, settled 0099) and every faction causing it, strongest first, so the UI can name the cause. Areas: task speed (Crew), growth (Colonists), sabotage (Loyalists), research (Academy), industry output (Guilds), defenses (Guard), prices (Exchange), morale (Remembrance), holdings (Frontier and conquered peoples). Systems apply it in their own epics; the Crew's task-speed trouble is not applied to durations yet, since crew morale already slows tasks at low Crew favor (a design call for the batch).
- **Severe events:** every change through the favor change API starts a `faction-trouble-check` timer for any Hated faction that has a severe event (mutiny, strike, desertion, uprising, sabotage, protest; none for the Colonists, the Academy or the Exchange). Each check, every 90 game days, rolls a 25% chance from the `favor-trouble` seeded stream and raises `faction-severe-event`; the checks stop when the faction leaves Hated. Both numbers are provisional (Q120).
- **Offline cap:** a faction's record keeps `severeAt`; another severe event can't fire until the Commander has visited since. Galaxy state v14 (identity migration).
- The HUD names each severe event ("The Guilds have gone on strike.").

Walk: on the local API, `fresh-start`, the Guilds formed and were dropped tier by tier to Hated (0). After skipping 1 then 2 more real days, the report showed one strike (the Guilds), no more while away. The Postman Dev actions folder passed; the dev clock was reset.
