# AR-0130 — Favor and factions panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0119](done/AR-0119-favor-fading.md), [AR-0120](done/AR-0120-ripples-and-opinions.md), [AR-0121](done/AR-0121-internal-factions.md), [AR-0122](done/AR-0122-faction-trouble.md), [AR-0123](done/AR-0123-factions-over-time.md), [AR-0124](done/AR-0124-atrocities.md), [AR-0125](done/AR-0125-offline-favor-floor.md), [AR-0126](done/AR-0126-collapse-stages.md), [AR-0127](done/AR-0127-recovery-actions.md), [AR-0128](done/AR-0128-breakaways-and-successor-states.md), [AR-0129](done/AR-0129-retire-command.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0079](../lore/decisions/0079-internal-factions.md) (63h), [0082](../lore/decisions/0082-collapse-and-retirement.md), [0099](../lore/decisions/0099-favor-numbers.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0130-favor-and-factions-panel` |
| PR | |

## Context

Players need to see who their people are, how they feel and why, and what to do when trouble comes.

## Requirements

1. Faction panel: each faction's influence, tier, value, trend, current wants and objections, trouble it's causing, and the favor log with reasons.
2. Favor list for A.R.I., Enclaves and NPC factions with tiers and trends; the ripple preview before acting toward a Commander.
3. Warning banners at Unrest, Rebellion and Crisis; a Crisis screen with the countdown, the Final Warning and recovery actions.
4. Retire Command with its warning and confirmation.
5. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [ ] Every favor and faction action works from the UI.
- [ ] Warnings and the Crisis screen appear at the right stages.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `collapse-crisis`, read the Final Warning, take a recovery action, skip time, see the Crisis close.

## Out of scope

- Per-system screens.

## Notes

Explain every number: tier, trend and the reasons behind recent changes.
