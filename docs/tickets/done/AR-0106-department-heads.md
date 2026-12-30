# AR-0106 — Department heads

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | L |
| Depends on | [AR-0101](AR-0101-departments-and-starting-part.md), [AR-0064](AR-0064-template-engine.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46c), [0097](../../lore/decisions/0097-department-details.md) (D3), [0035](../../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0106-department-heads` |
| PR | [#160](https://github.com/abrown5421/astral-reach/pull/160) |

## Context

Each department has a head with a benefit and a drawback. Heads age, retire or die; the Commander chooses a replacement from 3 crew candidates.

## Requirements

1. A trait list for heads: each trait has a benefit and a drawback affecting speed, quality or risk (data, so it can grow).
2. Seeded heads at the start; each has an age that advances with game time.
3. Retirement and death as timers with odds rising with age (tuning).
4. On a vacancy: three seeded crew candidates and a **Deputy** runs the department (D3) until the Commander chooses with a `ChooseHead` command. The game never chooses.
5. A **head-bio** text type (description tier) with templates written to the guide (AR-0067).
6. Events for retirement, death and appointment.
7. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Heads age and eventually retire or die.
- [x] A vacancy offers three candidates and installs a Deputy.
- [x] The Deputy has no traits.
- [x] Bios render from templates.

## Test plan

**Automated:**
- Sim tests across long time gaps.
- Template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Commander succession (E23).

## Notes

Head traits should be readable at a glance: one clear benefit, one clear drawback.

Built with: Six head traits as data (`departments/traits.ts`), each one benefit and one drawback on different axes of speed, quality and risk: Driven (faster, more mishaps), Pragmatic (faster, rougher results), Meticulous (better results, slower), Daring (better results, more mishaps), Cautious (fewer mishaps, slower), Conventional (fewer mishaps, rougher results). `headEffects` gives the multipliers (Q118 strength 15%); speed feeds the head factor of task durations, quality and risk wait for the task kinds of later epics; a Deputy is neutral on all three. Heads get a seeded trait from their own stream and age a game year a real day. Each head's departure is rolled once at appointment (yearly death odds doubling with age, retirement from 60, certain by 75; Q118) and scheduled as one `head-departure` timer, so a head lost offline resolves on catch-up. On departure a Deputy runs the department and three seeded crew candidates (different traits, ages 28–50) wait; `choose-head` {department, candidateId} appoints one and rolls their departure. The game never chooses. Events: `head-retired`, `head-died` and `head-appointed`. The view shows each head's trait and a vacancy's candidates. The `head-bio` text type (description tier, long) is in template version 4 with its fixture, and the API serves it at `texts/head-bio:<head ID>`. Galaxy schema 9 migrates existing heads to the same traits and departures a new Commander gets. Walk: the Postman Departments folder skips 45 days (every head gone, Science run by a Deputy with three candidates), reads a candidate's bio, chooses them, and gets the refusals (422, 404): ALL PASSED.
