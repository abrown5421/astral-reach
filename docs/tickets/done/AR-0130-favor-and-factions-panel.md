# AR-0130 — Favor and factions panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | L |
| Depends on | [AR-0119](AR-0119-favor-fading.md), [AR-0120](AR-0120-ripples-and-opinions.md), [AR-0121](AR-0121-internal-factions.md), [AR-0122](AR-0122-faction-trouble.md), [AR-0123](AR-0123-factions-over-time.md), [AR-0124](AR-0124-atrocities.md), [AR-0125](AR-0125-offline-favor-floor.md), [AR-0126](AR-0126-collapse-stages.md), [AR-0127](AR-0127-recovery-actions.md), [AR-0128](AR-0128-breakaways-and-successor-states.md), [AR-0129](AR-0129-retire-command.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0079](../../lore/decisions/0079-internal-factions.md) (63h), [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0099](../../lore/decisions/0099-favor-numbers.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0130-favor-and-factions-panel` |
| PR | [#186](https://github.com/abrown5421/astral-reach/pull/186) |

## Context

Players need to see who their people are, how they feel and why, and what to do when trouble comes.

## Requirements

1. Faction panel: each faction's influence, tier, value, trend, current wants and objections, trouble it's causing, and the favor log with reasons.
2. Favor list for A.R.I., Enclaves and NPC factions with tiers and trends; the ripple preview before acting toward a Commander.
3. Warning banners at Unrest, Rebellion and Crisis; a Crisis screen with the countdown, the Final Warning and recovery actions.
4. Retire Command with its warning and confirmation.
5. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [x] Every favor and faction action works from the UI.
- [x] Warnings and the Crisis screen appear at the right stages.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `collapse-crisis`, read the Final Warning, take a recovery action, skip time, see the Crisis close.

## Out of scope

- Per-system screens.

## Notes

Explain every number: tier, trend and the reasons behind recent changes.

Built with: The Favor panel (`apps/web/src/favor/FavorPanel.tsx`), a starting Vessel panel:

- **Your people:** combined favor, then each internal faction's influence, favor and tier, trend ("Rising toward 50"), the trouble it causes now ("40% slower tasks; risks mutiny"), and its wants and objections (0079 63b).
- **Others:** A.R.I., Enclaves and NPC factions with favor, tier and trend.
- **Favor log:** newest first, each change with its game date, the change (and what it was capped from), the value after, the reason in words, ripples ("a ripple from the Crew"), and whether it was your choice or circumstance.
- **Collapse:** banners at Unrest and Rebellion. A Collapse Crisis shows its countdowns to the Final Warning and the end. On the last day the Final Warning explains the 1-real-day grace.
- **Recovery actions:** each with its effects after the caps. Concessions and Amnesty send their commands; Abdication confirms first. Relief shows why it's closed (nothing to hand out until E15/E21; its supply picker comes then).
- **The underground:** suppress and purge, each after a confirmation that spells out the costs.
- **Retire Command:** closed during a Crisis; otherwise a confirmation dialog whose button stays disabled until RETIRE is typed. After a fall or retirement, the panel says so and links to Begin Expedition.
- **Overview card:** combined favor, the collapse stage and factions in trouble.
- Sim: each favor holder in the view now carries its rest point, trend and (for internal factions) current trouble. `ConfirmDialog` gained `confirmDisabled`.

Not built: the ripple preview before acting toward a Commander. No action toward a Commander exists yet (diplomacy, E24); it belongs with that action.

Walk (headless browser, local API and Vite, fresh-start): with the people driven into a Collapse Crisis, the panel showed the banner with both countdowns, the recovery actions with effects, the Crew row ("Hated (12.5), Rising toward 50, 40% slower tasks; risks mutiny"), and Retire disabled. A Concession to the Crew ended the Crisis (Rebellion banner), and the log's top line read "The Crew +15 … Concessions, Your choice". A real day later, fading had raised combined favor to Hostile (25.6), and the Overview card matched. Retire's confirm stayed disabled until RETIRE was typed; then the panel showed "You retired from command." No console errors.
