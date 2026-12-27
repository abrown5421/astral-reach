# AR-0057 — Interface stages and panels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0045](../../lore/decisions/0045-ship-to-civilization.md) (81f), [0066](../../lore/decisions/0066-milestones.md) (interface stages), [glossary: Interface Stage](../../lore/glossary.md) |
| Branch | `feat-ar-0057-interface-stages-and-panels` |
| PR | [#64](https://github.com/abrown5421/astral-reach/pull/64) |

## Context

Four interface stages (Vessel, Home System, Sector, Galactic) add panels and map levels with milestones; nothing is removed.

## Requirements

1. A panel registry in the web app: each panel declares its ID, name, interface stage and the unlock key it needs.
2. The view (from E11 onward) lists the Commander's unlocks and current interface stage; until then, a placeholder unlock list in the view part.
3. Locked panels are hidden; unlocked panels never disappear, even if data goes missing.
4. When a stage or panel unlocks, show a one-time notice introducing it.
5. UI text uses glossary terms exactly ([glossary](../../lore/glossary.md)).

## Acceptance criteria

- [x] Panels show or hide according to unlocks.
- [x] A newly unlocked panel is announced once.
- [x] Unlocked panels never disappear.

## Test plan

**Automated:**
- Component tests with fixture unlock lists.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- The real milestone unlocks (E11).

## Notes

Keep stage names exactly as the glossary has them.

Built with: The sim's new `interface` view part (`contract/interface.ts`) carries the Commander's interface stage (`vessel`, `home-system`, `sector`, `galactic`) and unlock keys. It is a placeholder until E11: every Commander is at Vessel with no unlocks.
- Dev builds replace that part with one that adds grants from a new `grant-dev-unlock` dev action. Stages only rise. The action is in Postman.
- The web panel registry gives each panel a stage, an unlock key (null for starting panels) and an intro. A panel shows once its stage is reached and its key is held.
- The HUD remembers per Commander in localStorage what it has shown, and shows the union with the view, so unlocked panels never disappear. A new stage or panel is announced once in a dialog, and "Continue" remembers it.
- Because the memory is per browser, another browser announces it again. Server-side acknowledgement could come with E11 if wanted.
- The top bar shows the interface stage. A locked panel's URL says "This panel isn't unlocked yet."
- A dev-only "Dev panel" (unlock key `dev-panel`) lets unlocks be walked.
- Also fixed the feed's empty state repeating "Events" under its heading (AR-0056).
