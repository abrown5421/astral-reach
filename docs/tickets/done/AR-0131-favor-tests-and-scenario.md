# AR-0131 — Favor tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0118](AR-0118-favor-core.md), [AR-0119](AR-0119-favor-fading.md), [AR-0120](AR-0120-ripples-and-opinions.md), [AR-0121](AR-0121-internal-factions.md), [AR-0122](AR-0122-faction-trouble.md), [AR-0123](AR-0123-factions-over-time.md), [AR-0124](AR-0124-atrocities.md), [AR-0125](AR-0125-offline-favor-floor.md), [AR-0126](AR-0126-collapse-stages.md), [AR-0127](AR-0127-recovery-actions.md), [AR-0128](AR-0128-breakaways-and-successor-states.md), [AR-0129](AR-0129-retire-command.md) |
| Canon | [0099](../../lore/decisions/0099-favor-numbers.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0049](../../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0131-favor-tests-and-scenario` |
| PR | [#187](https://github.com/abrown5421/astral-reach/pull/187) |

## Context

Favor is the one way to lose, so its safeguards need stacked worst-case tests.

## Requirements

1. One-tier cap under the worst single events, including a purge.
2. Offline floor: a week away with starvation, outbreaks and neglect never reaches Rebellion.
3. Collapse is never reached without the Final Warning plus 1 real day, across many timing patterns.
4. Solvability: in worst-case states, at least one recovery action is affordable and can lift combined favor out of Hated.
5. Fading and ripples give identical results in one advance or many.
6. A `collapse-crisis` scenario: a civilization in a Collapse Crisis with the Final Warning due.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `collapse-crisis` and walk the panel.

## Out of scope

- Cross-system worst cases (E35).

## Notes

Use the catch-up harness (AR-0011).

Built with: Stacked worst cases for favor (`packages/sim/src/favor/safeguards.test.ts`) and the `collapse-crisis` scenario:

- **One tier per event:** the largest loss to every holder at once, every Atrocity, and a purge, each from the top and bottom of every tier. No internal faction and not the combined total drops more than a tier. (A.R.I. and Enclaves answer an Atrocity in full, as 0062 covers your own people.)
- **Offline floor:** a week away under three stacked ambient losses (stand-ins for starvation, outbreaks and neglect), checked every hour from four starting levels, never reaches Rebellion, and gives the same result however the week is sliced.
- **Final Warning plus a day:** 40 seeded patterns of visits and absences under relentless harsh choices. Every fall comes after the Final Warning event and at least a real day after the first visit that saw it.
- **A way out:** four worst states (every faction at 0; after a purge; amnesty and every concession spent; three weeks away under harsh choices). Each still has an affordable recovery action that alone lifts the people out of Hated.
- **Fading and ripples:** two weeks of rippling choices and recovery commands give identical results with single, hourly, daily and random catch-up steps (AR-0011 harness).
- **`collapse-crisis` scenario:** the people in a Collapse Crisis with the Final Warning open, in the library check.

**Bug found and fixed:** tier floors are two-decimal numbers (14.29, 28.57, …), and combined favor is an influence-weighted average. Factions held exactly at a floor by the one-tier cap could average to a hair below it (14.29 − 3 × 10⁻¹⁵), which read as the tier below. One event from Unfriendly could then read as Hated and open a Collapse Crisis. `favorTier` now allows 10⁻⁹ of rounding slack.

Walk (headless browser, local API and Vite): loaded `collapse-crisis` and opened the Favor panel. It showed the Final Warning banner ("Crisis ends in 22h 59m"), with Concessions to the Crew and to the A.R.I. Loyalists, Amnesty, Relief and Abdicate offered. Amnesty alone lifted the people to Rebellion (Hostile 27.6). Two real days later fading had raised them to Unfriendly (31.6), and the game was not over. No console errors.
