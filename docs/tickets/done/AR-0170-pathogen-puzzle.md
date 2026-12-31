# AR-0170 — Pathogen puzzle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | L |
| Depends on | [AR-0168](AR-0168-disease-and-outbreaks.md), [AR-0137](AR-0137-artifact-framework.md) |
| Canon | [0078](../../lore/decisions/0078-puzzle-layers.md), [0067](../../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0170-pathogen-puzzle` |
| PR | [#228](https://github.com/abrown5421/astral-reach/pull/228) |

## Context

A new outbreak starts from an unknown pathogen; lab tests narrow it down.

## Requirements

1. Each outbreak has a seeded pathogen and a short candidate list, narrowed for free by symptoms and exposure source.
2. Lab test commands (culture, stain, sequencing panel, exposure tracing, treatment trial), ~30–60 min and supplies each; each rules candidates out or reveals a trait.
3. Naming the pathogen: a correct call cuts research time and gives a targeted treatment; a wrong guess costs only time and doses.
4. **Pathogen Profile** and **Treatment Protocol** artifacts.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Tests narrow candidates correctly.
- [x] A correct name speeds research.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/lab.ts`, `pathogen-traits.ts` and `pathogen-artifacts.ts`; state v39 gives each outbreak what the lab knows (test results, candidates ruled out, identified).

- **Pathogen traits** (seeded per galaxy from their own stream, never stored; 0078 98e): two symptoms of five (fever, cough, rash, fatigue, tremors), the four exposure sources of five it can come by, and a signature for each lab test: culture (fast, slow or no growth), stain (positive, negative, mixed), sequencing panel (family A–D) and exposure tracing (fauna, flora, water, soil). Exposure now only picks pathogens that can come by the source, so the source narrows honestly.
- **Candidates:** the galaxy's pathogens of the outbreak's infection type that show its presenting symptom and can come by its source; free, and always holding the pathogen. Across 40 seeds: 1 candidate 14%, 2–3 70%, 4–6 16%.
- **Lab tests** (`lab-test`, Science): culture about an hour and 2 Medpacs, stain 30 minutes and 1, sequencing panel an hour and 3, exposure tracing 45 minutes and none. Each reads the signature and rules out candidates that differ; with all four in, 99% come down to one.
- **Treatment trial** (`treatment-trial`, Medical, 45 minutes, half a treatment's doses in Medpacs): names a candidate. Wrong: it's ruled out, nothing else lost. Right: the outbreak (and any other of that pathogen) is identified and a **Pathogen Profile** is made, and a **Treatment Protocol** too if the type's treatment is researched (else when the research finishes).
- **Payoffs:** a held profile of the type cuts treatment research to a quarter; a protocol halves the matching treatment's doses (also for standing orders); a profile names later outbreaks of that pathogen at once, and a copy names the receiver's (trade, E28).
- **View:** each outbreak's presenting symptom, its pathogen once identified, and the lab (results, ruled out, candidate profiles, remaining). Numbers are Q105.

Walk (API, local, `hunting-ground`): the third hunt of b2:sp8 started a fungal outbreak presenting a rash: three candidates. A trial on a made-up candidate was refused. The culture (fast growth) ruled one out, the stain (negative) another; a repeat of each was refused while it ran. The trial on pathogen-18 was correct and made a Pathogen Profile; fungal research then took 3.3 real hours (about 11 without).
