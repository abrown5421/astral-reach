# AR-0057 — Interface stages and panels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0045](../lore/decisions/0045-ship-to-civilization.md) (81f), [0066](../lore/decisions/0066-milestones.md) (interface stages), [glossary: Interface Stage](../lore/glossary.md) |
| Branch | `feat-ar-0057-interface-stages-and-panels` |
| PR | |

## Context

Four interface stages (Vessel, Home System, Sector, Galactic) add panels and map levels with milestones; nothing is removed.

## Requirements

1. A panel registry in the web app: each panel declares its ID, name, interface stage and the unlock key it needs.
2. The view (from E11 onward) lists the Commander's unlocks and current interface stage; until then, a placeholder unlock list in the view part.
3. Locked panels are hidden; unlocked panels never disappear, even if data goes missing.
4. When a stage or panel unlocks, show a one-time notice introducing it.
5. UI text uses glossary terms exactly ([glossary](../lore/glossary.md)).

## Acceptance criteria

- [ ] Panels show or hide according to unlocks.
- [ ] A newly unlocked panel is announced once.
- [ ] Unlocked panels never disappear.

## Test plan

**Automated:**
- Component tests with fixture unlock lists.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- The real milestone unlocks (E11).

## Notes

Keep stage names exactly as the glossary has them.
