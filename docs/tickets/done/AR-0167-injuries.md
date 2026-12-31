# AR-0167 — Injuries

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0101](AR-0101-departments-and-starting-part.md) |
| Canon | [0041](../../lore/decisions/0041-disease-and-medicine.md), [0040](../../lore/decisions/0040-food-medicine-logistics.md) |
| Branch | `feat-ar-0167-injuries` |
| PR | [#225](https://github.com/abrown5421/astral-reach/pull/225) |

## Context

Injuries come from landings, incidents, radiation and combat; Medpacs treat them.

## Requirements

1. An injury model on crew: severity, healing time, untreated worsening, death.
2. Medical treatment tasks using Medpacs; a Bloom field medicine boost (AR-0147).
3. Injured crew don't count toward department crew until healed.
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Injuries heal or worsen as specified.
- [x] Crew counts reflect injuries.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/injuries.ts` and `injury-hooks.ts`; state v36 adds each Commander's injured crew.

- **Injuries** are groups of crew from one department with a severity (minor, serious, critical) and a cause. Injured crew leave their department until they heal but still eat (they count in the food headcount).
- **Untreated** (an `injury-course` timer): minor heals after 2 game months; serious worsens to critical after 3; critical kills half (at least one) after 3, and the survivors pull through as minor. The longest course ends within about 16 real hours, so absence alone is never a disaster, and no one dies of a minor or serious injury.
- **Treatment** (`treat-injuries`, Medical, 10 game days): one Medpac a person from the ship stores (a new `stores` task input), then they heal a game month later, whatever the severity. **Field Medicine** (Bloom, NT-3) halves both the healing time and the Medpacs; it now attaches to `treat-injuries`. The Remembrance's dislike of Bloom on people stays data, as for the other boosts.
- **Sources** (0041 79c): containment incidents hurt Engineering, refining accidents hurt Mining and Refining (both serious, tuned); a ground survey's landing party (Tactical) is hurt by harmful hazards where it sets down (heat, cold, radiation, quakes, cave-ins, heavy gravity), 15% each; dangerous prey wounds 1–2 Hunting crew (serious), with odds scaling with its threat; toxic meat poisons anyone (minor).
- **Manifest view:** gains the injuries.
- Numbers are Q95.

Walk (API, local, `hunting-ground`): an unsurveyed hunt of toxic b2:sp9 put 5 Engineering crew into a minor poisoning injury (Engineering 14 → 9, awake still 90). Treating them took 5 of 35 Medpacs; a second treatment was refused while the first ran. Six hours later they were healed and Engineering was back to 14.
