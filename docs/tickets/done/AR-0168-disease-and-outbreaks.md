# AR-0168 — Disease and outbreaks

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | L |
| Depends on | [AR-0167](AR-0167-injuries.md), [AR-0083](AR-0083-species-from-physics.md), [AR-0118](AR-0118-favor-core.md) |
| Canon | [0041](../../lore/decisions/0041-disease-and-medicine.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0078](../../lore/decisions/0078-puzzle-layers.md), [0042](../../lore/decisions/0042-medical-numbers.md) |
| Branch | `feat-ar-0168-disease-and-outbreaks` |
| PR | [#226](https://github.com/abrown5421/astral-reach/pull/226) |

## Context

Disease reaches the crew and every holding; humans can carry it to Enclaves.

## Requirements

1. Infection types (bacterial, viral, fungal); chance per exposure = base × biochemical similarity × (1 − resistance).
2. Outbreak severity levels and spread; untreated infection outcomes.
3. Threats grow with milestones; matching treatment research unlocks alongside.
4. Offline cap: an outbreak can't rise above Serious while the player is offline (0062 92f).
5. Infecting an Enclave lowers favor with it (AR-0118).
6. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Exposure odds follow the formula.
- [x] The offline cap holds over a week.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/outbreaks.ts`, `pathogens.ts` and `exposure-hooks.ts`; state v37 adds each Commander's outbreaks among the crew.

- **Pathogens** are seeded per galaxy and never stored: 6 of each infection type (viral, bacterial, fungal), each with a virulence (starting step 1–3), a lethality factor, a chance to clear up while Mild, and a milestone tier from which it can strike (0041 79e). Later traits (symptoms, lab signatures for AR-0170) roll from their own streams.
- **Exposure** (`expose`): the seed picks a pathogen of the Commander's tier, then the chance is base × Biochemical Similarity × (1 − resistance) (0042 80a): landing on a world with life 5% (its most human-like species), hunting 10%, eating hunted meat 4% (proposed), Enclave contact 3%, trade 2%. Resistance is a hook (0 until AR-0169). Landings and hunts are wired; contact and trade call it when they land.
- **Course** (an `outbreak-course` timer, a half-step about every 3 real hours): Mild may clear up; otherwise it rises a step. Outbreaks start no higher than Serious. **Offline cap** (0062 92f): while the Commander is away, and until they've been back long enough to respond (the favor offline floor's test), it holds at Serious.
- **Untreated:** output falls by the worst outbreak's level (−10/25/50/75%, through the task duration's morale factor); from Serious, deaths (at Serious a chance of one a half-step, then a share of those awake); ambient favor loss with every internal faction each half-step (the offline floor holds it back).
- **Treatment** (`treat-outbreak`, Medical): Medpacs, a dose per 10 awake, lower it a half-step; below step 1 it's cured (0042 80e).
- **Enclaves** (`carryToEnclave`): contact while the crew carries an outbreak may infect a met Enclave (3% × similarity) and drops favor with it by 5 (0041 79a).
- **Manifest view:** the outbreaks (level, step, source, held; the pathogen stays unknown) and the output loss. Numbers are Q95.

Walk (API, local, `hunting-ground`): nine hunts of b2:sp8 in a row; the ninth's meat started a Mild outbreak (output −10%). One treatment took 9 Medpacs; a second was refused while it ran. An hour later it was cured and output was back to full.
