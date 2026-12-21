# 0102 — The Nutrillium ladder

Status: Accepted
Date: 2026-12-21
Area: Lore + Design
Completes: [0016](0016-nutrillium-and-travel.md) (NT-5 as a weapon, forward-only displacement), [0018](0018-nutrillium-ore-and-refining.md) and [0060](0060-refining.md) (what NT-1 to NT-6 are for), [0038](0038-resources-and-materials.md)
Related: [0041](0041-disease-and-medicine.md), [0059](0059-combat.md), [0063](0063-genetics.md), [0068](0068-logistics.md), [0078](0078-puzzle-layers.md), [0086](0086-distress-beacons.md), [0089](0089-forces-and-battle-log.md), [0098](0098-milestone-numbers-and-the-translocator.md)

## Context
Only NT-7, NT-8 and NT-9 had defined uses; NT-5 was "a weapon, TBD" and NT-1 to NT-4 and NT-6 had none. The developer wants all nine behaviors defined: **NT-7, 8 and 9 the most useful no matter what**, and the others minor and unstable, with value in trade and in societies, and uses woven through the game's other systems.

## Decision

### N1. The ladder
Each behavior couples to the quantum vacuum differently. The lower the number, the shorter-lived and twitchier the effect.

| NT | Name | What it does | Uses |
|---|---|---|---|
| **1** | **Flash** | Releases its energy as light and heat when disturbed | Blasting charges for mining (a small yield or speed bonus); flares that extend distress beacon range; celebrations that give a small one-time Prosperity bump |
| **2** | **Static** | Holds and releases a huge electric charge | **Surge Cells** that speed an emergency repair or cover a power shortfall for a while; **EMP Charges**, the counter to Drone Squads and Drone Wings (already weak to electromagnetic interference, [0089](0089-forces-and-battle-log.md)); a small edge for combat hacking |
| **3** | **Bloom** | Briefly speeds cell growth | Fertilizer (a temporary farm yield boost); field medicine (faster healing of injuries, a better Medpac); faster Genetics test cultures |
| **4** | **Echo** | Resonates with other Nutrillium nearby | Lower scan noise for Nutrillium ore and the exotic band; cheaper fold-current probe readouts; helps detect hidden NT stockpiles and Nutrillium-Bonded species |
| **5** | **Rift** | Tears a hole in spacetime and throws matter forward in time and elsewhere in space | **Rift munitions**, the galaxy's common weapon (N3) |
| **6** | **Anchor** | Stiffens spacetime locally, the opposite of Rift and Fold | Lines containment (more capacity for unstable NT); **Rift Dampers** (a defense module that blunts Rift munitions); slightly lowers misjump risk; upkeep for **Translocator Anchors** |
| **7** | **Slow** ("the slow stuff") | Slows metabolic rates | Cryostasis; the Longevity Regimen |
| **8** | **Burn** | Propels a ship to about 75% of light speed | In-system travel |
| **9** | **Fold** | Shortens the distance a ship must travel | The jump drive; the Translocator |

### N2. What keeps 1–6 minor
- **NT-1 to NT-4 and NT-6 decay over time** unless held in containment, fastest at the bottom of the ladder; overfilling containment risks incidents ([0060](0060-refining.md)). NT-5 is stable in containment but dangerous to handle.
- Each catch is part of the behavior: **Flash** is the most incident-prone; **Static** discharges on its own; **Bloom** carries mutation risk (crop flaws, side effects) and the Remembrance dislikes its use on people; **Echo**'s readings drift; **Anchor** slowly loses strength and needs replacing.
- **No lower behavior replaces NT-7, NT-8 or NT-9**, or is ever required to survive (design rule 11). Every use is a bonus over a baseline that works without it.

### N3. Rift munitions (developer's direction)
- **Displacement, not destruction.** A Rift hit cuts part of its target out of the present and throws it **forward in time**, never back ([0016](0016-nutrillium-and-travel.md)).
- **Against ships:** Integrity damage that partly ignores shields and armor: the armor-breaker beside kinetic, beam and missile weapons.
- **Against ground forces:** some units are displaced: they leave the battle and **reappear later**, shaken (low cohesion) and possibly elsewhere in the system. Displaced units always return; none are lost to time.
- **Charge levels (developer's idea):** each Rift shot is fired at **Charge 1, 2 or 3**. Higher charges use more NT-5, throw victims further forward (roughly hours, about a day, a few days) and carry more misfire risk. Displacement is capped at a few real days, so it never becomes a permanent removal (rule 11).
- **Misfires** can displace the firer's own units or ship sections, by the same rules.
- **Rift Dampers** (NT-6) are the counter. Enclaves use Rift munitions commonly; Interstellar Powers' ships carry them.

### N4. Woven through other systems
- **Refining:** the low behaviors are deliberate targets at the landscape's dangerous edges and normal byproducts otherwise ([0060](0060-refining.md)); containment makes them worth keeping.
- **Trade:** Enclave archetypes prize particular behaviors (for example Bloom for a Symbiotic Biosphere culture, Rift for militarist powers), so they carry real trade value.
- **Factions:** the Guard wants Rift stockpiles; the Academy wants Echo for research; the Remembrance objects to Bloom on humans; the Guilds want Flash for mining.
- **A.R.I.** buys NT-5 for its forces, which gives it a Contract line.
- **The Translocator:** each Anchor consumes NT-6 as upkeep, on top of the NT-9 per transfer ([0098](0098-milestone-numbers-and-the-translocator.md)).

### N5. Numbers
Decay rates, bonus sizes, Rift damage, displacement times per charge, misfire odds, damper strength and Anchor upkeep go to a new numbers question, **Q119**.

## Alternatives considered
- **Rift as plain heavy damage:** simpler, but less distinctive and harsher on casualty favor.
- **Useful lower behaviors that compete with 7–9:** would blur the scarcity that drives the game.
- **Sending matter into the past:** breaks the shared timeline of a persistent galaxy.

## Consequences
- New terms: Flash, Static, Bloom, Echo, Rift, Anchor, Slow, Burn, Fold (behavior names); Rift Munitions, Rift Charge, Displacement, Rift Damper, Surge Cell, EMP Charge.
- New numbers question Q119.
- Nutrillium, combat, travel and materials docs reflect the ladder.
