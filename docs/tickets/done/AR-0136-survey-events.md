# AR-0136 — Survey events

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0134](AR-0134-survey-levels.md), [AR-0078](AR-0078-sites.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md) (8h), [0100](../../lore/decisions/0100-surveying-details.md) (S9) |
| Branch | `feat-ar-0136-survey-events` |
| PR | [#192](https://github.com/abrown5421/astral-reach/pull/192) |

## Context

Surveys can turn up seeded finds.

## Requirements

1. Seeded finds per body and survey level: anomalies, salvage, signs of the derelict, Ferals attacking a landing party.
2. Each find is an event with a hook: anomaly and salvage sites (AR-0078), Feral fights (E18), injury and disease exposure (E16), derelict signs (E19).
3. Finds happen once per Commander per body and level.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Finds are deterministic per seed.
- [x] Each fires once.
- [x] Hooks are called with the right data.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Resolving fights or injuries (their epics).

## Notes

Finds should feel like discoveries: give each a readout line.

Built with: Survey finds (`packages/sim/src/survey/finds.ts`), rolled once per Commander, body and level:

| Find | Level | When | Hook |
|---|---|---|---|
| `anomaly` | 1 | the system has an anomaly site (AR-0078); one seeded planet's scan shows it | sites |
| `derelict-signs` | 1 | in the Commander's arrival system, 30% per body | the derelict (E19) |
| `salvage` | 2 | always on a ruin site's body; elsewhere 10% | sites |
| `ul-attack` | 3 | on a body with surface life, 25% | combat (E18) |

- **Once only:** when a survey raises what the Commander knows of a body, every level it passes rolls (a ground survey of an unscanned body also rolls the orbital and detailed finds). Re-surveying at a reached level finds nothing.
- **Each find:** a `survey-find` event (kind, level, system, body, site, variety, readout line), its hook (`SurveyHooks.finds`, none wired yet), and a line in the task's readouts (`finds`).
- Injury and disease exposure on landing stays the ground survey's `landed` hook (AR-0134).
- `scatteredSites` is exported from the site map: a system's ruin and anomaly, cheap because it needs no starting regions.
- Chances are Q105. Design calls: the find table above; derelict signs only on orbital scans, with seeded line variants; "Unclassified Life" in system text (glossary: Feral is crew slang).

Walk (local API, `fresh-start`): orbital scans and detailed surveys of PMG-5228's planets turned up signs of the derelict near e and f, each with its own line; re-scanning a body found nothing new.
