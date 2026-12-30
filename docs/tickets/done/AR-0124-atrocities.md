# AR-0124 — Atrocities

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0120](AR-0120-ripples-and-opinions.md) |
| Canon | [0063](../../lore/decisions/0063-genetics.md), [0079](../../lore/decisions/0079-internal-factions.md), [0099](../../lore/decisions/0099-favor-numbers.md) (F3, F5), [factions and favor](../../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0124-atrocities` |
| PR | [#179](https://github.com/abrown5421/astral-reach/pull/179) |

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
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Victim, nearby and known holders all lose as specified.
- [x] Species extermination counts twice.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- What causes Atrocities (E32 Genetics, E18 Combat).

## Notes

Keep the record so the Chronicle and history can mention it later.

Built with: Atrocities (`packages/sim/src/favor/atrocities.ts`):

- **`commitAtrocity(state, commanderId, { kind, victim, sectorId }, { now, source? })`**: kinds `traced-pathogen`, `species-extermination`, `conquered-extermination`, `purge`. As one favor event (reason `atrocity-<kind>`):
  - the victim, if the Commander has favor with it, goes to 0 (the bottom of Hated; an internal faction victim drops at most a tier);
  - every other holder the Commander has met loses 20 per Atrocity (`favor.atrocityLoss`, settled 0099), internal factions at most a tier;
  - a species extermination adds two records and costs 40.
- **Holders in the sector the Commander hasn't met:** `atrocityLossAtContact` gives what they hold against the Commander at first contact (20 per Atrocity there), for E13.
- **Records** stay for good in the Commander's favor (`atrocities`, galaxy state v15, identity migration). `atrocitiesOf` is the hook for Conduct (E23), the Chronicle and history.
- **Public:** the `atrocities` view part shows the viewer's own and those of Commanders they detected (the milestone detection hook, none until E24).
- Fix: `applyFavorChanges` kept only holders and the log when it saved, dropping any other field; it keeps them now.
- Dev: `commit-dev-atrocity`, with a Postman request; the HUD marks an Atrocity ("You committed an Atrocity. Everyone who learns of it will remember.").

Walk: on the local API, `fresh-start`, a conquest, then exterminating `conquered-1` (to 0; Crew and Loyalists to 42.86, A.R.I. 55) and a species in another sector (two records; Crew and Loyalists to 28.57, A.R.I. 15). The Postman Dev actions folder passed twice; the dev clock was reset.
