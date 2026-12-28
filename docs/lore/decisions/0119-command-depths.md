# 0119 — Command Depths: Overview, Focus, Detail

Status: Accepted
Date: 2026-12-28
Area: Design

## Context
Strategy games often overwhelm new players with a crowded interface right after they sign in. In the design round of 2026-12-28 the developer asked for screens that start broad and calm and narrow as the player drills down: "We start grandiose and from a 100 foot view admin layer that narrows as we drill down … Essentially I want to ensure we don't overwhelm the player." Interface stages ([0045](0045-ship-to-civilization.md)) decide what exists over the course of the game; nothing yet decided how much one screen shows. Tracked as [AR-0381](../../tickets/done/AR-0381-command-depths.md).

## Decision
- **Every screen sits at one of three Command Depths:**
  - **Overview:** every area at a glance, spacious: each panel with a headline and anything needing attention. A galaxy opens here.
  - **Focus:** one subject: its queue, options and readouts. Opening a panel goes to its Focus.
  - **Detail:** one task, dense, with all its controls and data. A panel opens its Detail views.
- **One depth at a time.** The Commander goes one depth deeper at a time. A trail (Overview › panel › detail) always leads back up, and the browser's back button works the same way.
- **Urgent items surface at the Overview.** Warnings, A.R.I. Orders and anything time-critical always appear in the Overview's attention list, linking to where they're handled. No warning is visible only deeper down ([0061](0061-no-unwinnable-states.md): pressure must be warned).
- **Denser as you go down.** Each depth has its own spacing and type scale (tokens), so the Overview is spacious and a Detail view is compact.
- **Shortcuts stay.** The panel shortcuts (1–9) open a panel's Focus from any depth; 0 returns to the Overview.

## Alternatives considered
- **One dense dashboard:** everything visible at once; the overload this decision avoids.
- **Depth by interface stage only:** stages add panels over weeks, but a single screen could still be crowded.
- **Free navigation without a trail:** players lose their place when they drill into a deep view.

## Consequences
- Every new panel declares what it shows at the Overview (a headline and attention items) and which Detail views it has. Its epic places its content at the right depth.
- The HUD's routes are `/galaxy/:galaxyId` (the Overview), `/galaxy/:galaxyId/:panelId` (Focus) and `/galaxy/:galaxyId/:panelId/:detailId` (Detail).
