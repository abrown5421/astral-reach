# 0042 — Medical numbers and edge cases

Status: Accepted
Date: 2026-12-11
Area: Design
Resolves: Q80
Builds on: [0041](0041-disease-and-medicine.md)

All numbers are starting values, tuned in playtesting.

## Decision

### 80a: outbreak chance
**Chance = base chance × biochemical similarity × (1 − resistance reduction)**

| Exposure | Base chance |
|----------|-------------|
| Surveying or landing on a world with life | 5% |
| Hunting or harvesting Ferals | 10% |
| Contact with an Enclave | 3% |
| Traded goods and food | 2% |

Biochemical similarity runs from ~1.0 (life very like humans) to ~0.05 (very alien life).

### 80b: severity
Four levels, each split into **two half-steps** (eight steps in all), so treatment can move severity by half a level.

| Level | Steps | Output loss | Deaths |
|-------|-------|-------------|--------|
| Mild | 1–2 | −10% | None |
| Serious | 3–4 | −25% | Begin |
| Severe | 5–6 | −50% | Rise |
| Critical | 7–8 | −75% | Heavy (never wipes out the home world) |

An outbreak's starting severity depends on the pathogen's traits and the Commander's milestone.

### 80c: worsening
- Untreated, an outbreak rises **one level about every 6 real hours** (one half-step about every 3 hours; ~90 game days per level). Mild to Critical takes ~18 real hours.
- Mild outbreaks have a chance to clear up on their own.

### 80d: spread
- Each active supply route touching an infected holding has a **daily chance** to carry the outbreak along it, using the 80a formula.
- Enclaves catch disease through contact with your crews or holdings.

### 80e: treatment (developer's change)
- **Medpacs lower severity by half a level** (one step). Taking an outbreak below step 1 cures it, so Medpacs can cure a Mild outbreak, slowly.
- **The matching treatment** (Antiviral, Antibacterial, Antifungal) **cures an outbreak at any level.**
- Doses needed scale with the population affected.

### 80f: resistance
Each level reduces outbreak chance and starting severity: **L1 15%, L2 30%, L3 45%, L4 60%, L5 75%.** Never full immunity.

### 80g: quarantine
A **per-holding toggle** that halts every supply route in and out of it. Stops the spread; stops the supplies.

### 80h: disease between Commanders
- Only through **contact both choose**: trade, treaties, docking.
- **Both sides see any active outbreak before agreeing.**
- No deliberate bioweapons.

### 80i: crew losses
Crew who die reduce their department's capacity until replaced from the population (ties to Q46).

### 80j: the Commander
The Commander can be **injured or sick**, which weakens them for a time, but **disease never kills the Commander.** Succession stays tied to age unless Q41 adds other causes.

### 80k: Enclave outbreaks
Enclaves have **outbreaks of their own** as seeded history events, creating missions and demand for medicine.

## Consequences
- The medical system is complete at the design level; [medicine](../mechanics/medicine.md) holds the full rules.
- With Medpacs at half a level per course and outbreaks rising a level every ~6 hours, Medpacs can slow or hold an outbreak but struggle to end a serious one; the matching treatment is what ends it.
