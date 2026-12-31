# AR-0171 — Survival UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | L |
| Depends on | [AR-0164](AR-0164-food.md), [AR-0165](AR-0165-cryo-and-waking.md), [AR-0166](AR-0166-hunting.md), [AR-0169](AR-0169-treatments-and-resistance.md), [AR-0170](AR-0170-pathogen-puzzle.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0047](../../lore/decisions/0047-starting-inventory.md), [0041](../../lore/decisions/0041-disease-and-medicine.md) |
| Branch | `feat-ar-0171-survival-ui` |
| PR | [#230](https://github.com/abrown5421/astral-reach/pull/230) |

## Context

Players need to see their clocks and run the medical bay.

## Requirements

1. Manifest and clocks: food and NT-7 time left, crew and passengers.
2. Waking and rationing controls.
3. Medical bay: injuries, outbreaks, treatments, resistance.
4. Lab test board for the pathogen puzzle.
5. Glossary terms exactly; accessibility baseline ([0092](../../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [x] Every survival action works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `outbreak`, run lab tests, name the pathogen, treat.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `apps/web/src/survival/`: the Manifest and Medical panels, the Lab Board and hunting from the body panel.

- **Manifest panel:** the food and NT-7 clocks (game time left and a real-time countdown), those awake and eating, the passengers asleep, the ship stores and the kit as it arrived; rationing, waking passengers, returning them to cryo and the standing wake order. Its Overview card warns when food or cryo NT-7 has under a game year left.
- **Medical panel:** outbreaks (infection, severity, symptom, source, pathogen or candidates left, next change) treated with Medpacs or a researched treatment; injured crew and their treatment; Treatment Research by infection type (once samples are in), doses in stock and resistance with Build Resistance up to five; Make Medical Supplies (Medpacs, or researched treatments with Solace Lichen if asked); the latest medical readouts in plain words and the Medical queue. Its Overview card flags each outbreak.
- **Lab Board** (one per unidentified outbreak): the four Lab Tests (a done one shows its result), the candidate profiles with each signature, which still match and which are ruled out, and a Treatment Trial for each candidate left.
- **Hunting** on the body panel (in the vessel's system): each huntable species, listed by form and short ID until the writing layer names them, with Hunt and Species Survey. Hunt and survey readouts now read in the event feed.
- Glossary terms throughout (Manifest, Lab Test, Treatment Trial, Pathogen Profile, Species Survey); tables have captions, every control a label, refusals an alert.

Walk (browser, local, headless Edge): loaded `outbreak`. The Overview flagged the Mild fungal outbreak. The Manifest showed 9 years 3 months of food and 6 years 4 months of cryo NT-7; waking 50 passengers made it 5 years 10 months. On the Lab Board (fever, two candidates) the stain read positive for both; the Treatment Trial on pathogen-3 was right and saved a Pathogen Profile; Medpacs lowered the outbreak; Treatment Research then queued at a quarter of its time. Loaded `hunting-ground`: the body panel listed the species; a hunt took 12 (1,263 kg of food, 289 kg of Fauna Harvest) and a Species Survey read "Nutrition 87.4, safe to eat". Fixed on the walk: the trial button overflowed its column (now "Trial", named in full for screen readers); species read alike; hunt readouts were missing from the feed.
