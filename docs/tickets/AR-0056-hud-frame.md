# AR-0056 — HUD frame

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0051](done/AR-0051-game-display-widgets.md), [AR-0053](done/AR-0053-routing-and-app-frame.md), [AR-0021](done/AR-0021-read-path.md) |
| Canon | [0001](../lore/decisions/0001-browser-2d-client.md), [0045](../lore/decisions/0045-ship-to-civilization.md) (one HUD frame), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0056-hud-frame` |
| PR | |

## Context

One HUD frame for the whole game: panels and map levels are added as the civilization grows, nothing is swapped out (0045).

## Requirements

1. Load the Commander view (AR-0021) for the galaxy in the route.
2. Top bar: Commander name, galaxy, current game date and real time, current milestone (placeholder until E11).
3. Module navigation: a list of panels from the registry (AR-0057).
4. Main area showing the selected panel.
5. An event and report feed from the view's events, using AR-0051.
6. Keyboard shortcuts for switching panels, listed in a help dialog.
7. UI text uses glossary terms exactly ([glossary](../lore/glossary.md)).
8. Meets the accessibility baseline in [0092](../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.
9. The web app never runs the sim to change state; it only shows views and sends commands ([CLAUDE.md](../../CLAUDE.md) architecture rule 3).

## Acceptance criteria

- [ ] The HUD loads a Commander view and shows the top bar, navigation, panel area and feed.
- [ ] Panels switch by mouse and keyboard.
- [ ] The feed shows events.

## Test plan

**Automated:**
- Component tests with a fixture view.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Real panels (their epics).

## Notes

Start with one placeholder "Bridge" panel so the frame has something to show.
