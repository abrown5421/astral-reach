# AR-0131 — Favor tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0118](done/AR-0118-favor-core.md), [AR-0119](done/AR-0119-favor-fading.md), [AR-0120](done/AR-0120-ripples-and-opinions.md), [AR-0121](done/AR-0121-internal-factions.md), [AR-0122](done/AR-0122-faction-trouble.md), [AR-0123](done/AR-0123-factions-over-time.md), [AR-0124](done/AR-0124-atrocities.md), [AR-0125](done/AR-0125-offline-favor-floor.md), [AR-0126](done/AR-0126-collapse-stages.md), [AR-0127](done/AR-0127-recovery-actions.md), [AR-0128](done/AR-0128-breakaways-and-successor-states.md), [AR-0129](done/AR-0129-retire-command.md) |
| Canon | [0099](../lore/decisions/0099-favor-numbers.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0049](../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0082](../lore/decisions/0082-collapse-and-retirement.md), [0061](../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0131-favor-tests-and-scenario` |
| PR | |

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

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `collapse-crisis` and walk the panel.

## Out of scope

- Cross-system worst cases (E35).

## Notes

Use the catch-up harness (AR-0011).
