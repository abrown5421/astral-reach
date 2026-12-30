# AR-0124 — Atrocities

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0120](done/AR-0120-ripples-and-opinions.md) |
| Canon | [0063](../lore/decisions/0063-genetics.md), [0079](../lore/decisions/0079-internal-factions.md), [0099](../lore/decisions/0099-favor-numbers.md) (F3, F5), [factions and favor](../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0124-atrocities` |
| PR | |

## Context

An Atrocity costs huge favor with the victim and ripples to everyone who learns of it.

## Requirements

1. An Atrocity record: kind (traced pathogen use, species extermination, conquered population extermination, purge), victim, game time, sector.
2. Effects: the victim goes to Hated; every holder who learns of it loses 20 favor. **Who learns:** holders that have met the Commander, plus every holder in the same sector (F3).
3. Exterminating a species records a second Atrocity.
4. Internal factions still respect the one-tier cap.
5. A hook so Conduct (E23) can weigh Atrocities.
6. Atrocities are public: visible to Commanders who have detected the perpetrator (design rule 2).
7. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Victim, nearby and known holders all lose as specified.
- [ ] Species extermination counts twice.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- What causes Atrocities (E32 Genetics, E18 Combat).

## Notes

Keep the record so the Chronicle and history can mention it later.
