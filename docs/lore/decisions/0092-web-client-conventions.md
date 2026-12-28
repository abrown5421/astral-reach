# 0092 — Web client conventions

Status: Accepted, amended by [0118](0118-cold-steel-visual-identity.md) (visual direction: the Cold Steel identity)
Date: 2026-12-21
Area: Technical + Design
Builds on: [0001](0001-browser-2d-client.md), [0006](0006-tech-stack.md), [0045](0045-ship-to-civilization.md), [0066](0066-milestones.md)

## Context
Canon set a browser 2D client with HUD modules and maps (0001), one HUD frame that grows through four interface stages (0045, 0066), and the stack (0006). Planning the web shell (E05) found gaps: routing and test dependencies, styling, visual direction, supported screens, accessibility and language.

## Decision
- **Dependencies approved:**
  - **React Router** (runtime): URLs, sign-in redirects and the back button.
  - **React Testing Library and jsdom** (dev only): component tests under Vitest.
- **Styling:** plain **CSS Modules** (built into Vite) with **CSS variables** as design tokens. No UI component library and no CSS framework.
- **Visual direction:** a calm, dark **ship's console** look. Readable type, restrained color, and color reserved for meaning (danger, A.R.I., favor). Interface stages add panels without changing the look.
- **Supported screens:** desktop and laptop first, from about **1280 pixels** wide. Smaller screens get a polite notice. Phone and tablet support is a future item.
- **Accessibility baseline:** everything works from the keyboard with visible focus; text contrast meets **WCAG AA**; the reduced-motion setting is respected; meaning never relies on color alone.
- **Language:** English only, with no translation system. UI text uses glossary terms exactly.

## Alternatives considered
- **An in-house router:** fewer dependencies, but more code to own for a solved problem.
- **A UI component library or CSS framework:** faster at first, but fights a custom console look and adds weight.
- **Responsive to tablets from the start:** more work on every screen before the game exists.

## Consequences
- E05 builds the shell on these rules; later epics follow them.
- Phone and tablet support joins the board's Future list.
