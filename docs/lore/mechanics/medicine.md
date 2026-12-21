# Medicine and disease

Status: Canon ([0040](../decisions/0040-food-medicine-logistics.md), [0041](../decisions/0041-disease-and-medicine.md), [0042](../decisions/0042-medical-numbers.md)). Numbers are starting values, tuned in playtesting.
Related: [departments](departments.md), [resources](resources.md), [factions and favor](factions-and-favor.md)

## Medical supplies

| Supply | Unlocked | Use | Made from |
|--------|----------|-----|-----------|
| **Medpac** | At the start | Every kind of injury and infection; lowers an outbreak's severity by half a level | Common materials (water, carbon, polymers) |
| **Antiviral** | Research | Cures a viral outbreak at any severity | Common materials plus a biological ingredient |
| **Antibacterial** | Research | Cures a bacterial outbreak at any severity | Common materials plus a biological ingredient |
| **Antifungal** | Research | Cures a fungal outbreak at any severity | Common materials plus a biological ingredient |

Medical makes supplies from recipes. Doses needed scale with the population affected. The biological ingredient has an A.R.I. standard recipe from common Plant Biomass or Fauna Harvest; Solace Lichen makes a better version ([0074](../decisions/0074-master-material-list.md)).

## Injuries

Caused by combat, mining accidents, and hazardous worlds (heat, radiation, gravity). Treated with Medpacs.

## Outbreaks

- **Who:** the crew and the population at every holding. Humans can also infect Enclaves, which lowers your favor with them.
- **Causes (exposure):** landing on or surveying worlds with life; harvesting or hunting Ferals; contact with Enclaves; traded goods and food.
- **Biochemical similarity:** disease passes more easily between similar life, in both directions. Seeded species traits decide it. The same similarity sets how nourishing alien food is, so every hunt trades food value against disease risk; some very alien food is toxic *(proposed: poisoning is treated like an injury, and Science can identify toxicity by surveying a species first)* ([0046](../decisions/0046-logistics-timing-and-alien-nutrition.md)).
- **Chance per exposure** = base chance × biochemical similarity (~0.05 to ~1.0) × (1 − resistance reduction). Base chances: surveying or landing on a world with life 5%; hunting native fauna or Ferals 10%; eating hunted alien meat 4% *(proposed)*; Enclave contact 3%; traded goods and food 2% ([0045](../decisions/0045-ship-to-civilization.md)).
- **Other Commanders:** disease passes only through contact both choose (trade, treaties, docking), and both see any active outbreak before agreeing.
- **Engineered pathogens:** in war, Genetics can engineer a pathogen against a target species. Power costs heavily; blowback can hit your own people; tracing brings an Atrocity. NPC species can be exterminated (very hard, a second Atrocity); **a Commander's people never can.** The offline cap (nothing above Serious while the victim is offline) still applies ([0063](../decisions/0063-genetics.md)).
- **Enclaves** also have outbreaks of their own, as seeded history events.
- **Pathogens** are seeded (type: viral, bacterial, or fungal; traits; home world) and named by the writing layer.

### Severity

| Level | Steps | Output loss | Deaths |
|-------|-------|-------------|--------|
| Mild | 1–2 | −10% | None |
| Serious | 3–4 | −25% | Begin |
| Severe | 5–6 | −50% | Rise |
| Critical | 7–8 | −75% | Heavy (never wipes out the home world) |

- Starting severity depends on the pathogen's traits and your milestone.
- Untreated, an outbreak rises one level about every **6 real hours** (a half-step every ~3 hours). Mild outbreaks may clear up on their own.
- Medpacs lower severity one step (half a level); dropping below step 1 cures it. The matching treatment cures any level.

### Untreated
1. Output falls where it strikes.
2. Population dies at holdings.
3. Favor with your own people falls the longer it lasts.
4. It spreads to other holdings along supply routes: each active route touching an infected holding has a daily chance to carry it.

**Quarantine:** a per-holding toggle that halts every supply route in and out. Stops the spread and the supplies.

**Crew** who die reduce their department's capacity until replaced. **The Commander** can be injured or sick (weakened for a time), but disease never kills them.

**Never** wipes out the home world or ends the game on its own.

## Identifying a pathogen

A new outbreak's pathogen is unknown ([0078](../decisions/0078-puzzle-layers.md)). Symptoms and the exposure source narrow the candidates for free; **lab tests** (culture, stain, sequencing panel, exposure tracing, treatment trial) cost time and supplies and rule candidates out. Naming it correctly cuts research time sharply and gives a **targeted treatment** with fewer doses; a wrong guess costs only the trial. The baseline (broad research, the standard recipe, Medpacs) always works, including offline. Results are saved as a tradeable **Pathogen Profile** and **Treatment Protocol**.

## Progression

- Exploring further brings **new kinds** of threats; milestones raise their **severity.**
- **Research:** a milestone makes a treatment researchable; the first outbreak of its type starts the research (Medical and Science, from samples). **Until it finishes, only Medpacs work.**
- **Resistance:** civilization-wide and permanent, **five levels per type**, tracked separately (e.g. bacterial 5, viral 3, fungal 2). Each level reduces outbreak chance and starting severity: 15%, 30%, 45%, 60%, 75%. Never full immunity.

## Offline

**Standing medical orders** treat outbreaks automatically from stock, and **craft Medpacs** from common materials when stock runs out. Untreated outbreaks worsen slowly. **While the player is offline, an outbreak can't rise above Serious** until they've logged in and had a chance to respond ([0062](../decisions/0062-no-win-audit-floors.md)).

## Diplomacy

Curing an Enclave's outbreak can be a Contract (favor), or part of a Galactic Appeal ([0071](../decisions/0071-missions-and-contracts.md)). Medical supplies can be traded, and are worth much more to an Enclave in an outbreak.

## Open

None at the design level. Numbers are tuned in playtesting.
