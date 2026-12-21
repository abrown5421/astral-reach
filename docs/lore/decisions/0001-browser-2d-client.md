# 0001 — Browser-based 2D client, no game engine

Status: Accepted
Date: 2026-12-09
Area: Technical

## Context
Open questions Q1 (platform) and Q2 (presentation). Astral Reach is a strategy game. The Commander has no avatar and acts through maps, menus, and HUD modules. The developer's experience is in web development.

## Decision
- The game runs **in the browser**.
- Presentation is **2D and UI-driven**: flat maps (galaxy, sector, system), HUD navigation between modules (departments, ship, surveys, etc.), panels, and reports.
- **No game or rendering engine** (no Unity, Godot, Phaser, etc.). Maps are drawn with standard web tech: SVG or Canvas 2D. A 2D canvas library may be adopted later, through a new decision, if performance requires it.

## Alternatives considered
- **Native desktop app:** a larger toolchain the developer doesn't know, and no benefit for a UI-heavy strategy game. A desktop build can still come later by wrapping the web app (Electron or Tauri) without a rewrite.
- **Game engine:** made for real-time rendering and avatars, which this game doesn't have. It would make the UI-heavy parts harder.

## Consequences
- The UI is built with a web UI framework (see the tech stack decision).
- Known browser limitations: storage quotas (IndexedDB is fine for save data), no work while the tab is closed (covered by [0002](0002-time-model.md)), and the cost of drawing very large maps (handled by drawing only what's visible).
- A future desktop release means wrapping the web app, not porting it.
