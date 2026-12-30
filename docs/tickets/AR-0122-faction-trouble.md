# AR-0122 — Faction trouble

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0079](../lore/decisions/0079-internal-factions.md) (63d, 63g), [0099](../lore/decisions/0099-favor-numbers.md) (F5) |
| Branch | `feat-ar-0122-faction-trouble` |
| PR | |

## Context

A faction at low favor causes trouble in its own area long before the whole civilization is at risk.

## Requirements

1. Trouble modifiers by faction tier: Unfriendly 10%, Hostile 25%, Hated 40%, each in that faction's area (Guilds: industry output; Academy: research and puzzle readouts; Guard: defenses; Exchange: prices; Colonists: growth; Crew: task speed; Remembrance: morale; Frontier and conquered peoples: their holdings; Loyalists: sabotage and reports).
2. A query other systems call: `troubleModifier(state, area)`.
3. Severe events at Hated: mutiny risk (Crew), strikes (Guilds), desertion (Guard), uprising (conquered, Frontier), sabotage (Loyalists), protests (Remembrance), as seeded timers with tuned odds.
4. Offline caps: while the Commander is away, severe events can't fire more than once per faction per away period (0079 63g).
5. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Modifiers match each tier.
- [ ] Severe events fire only at Hated.
- [ ] The offline cap holds over a long absence.

## Test plan

**Automated:**
- Sim tests, including catch-up.

**Manual:**
- None; covered by tests.

## Out of scope

- What each affected system does with the modifier (their epics).

## Notes

Every modifier should show its faction and cause in the UI.
