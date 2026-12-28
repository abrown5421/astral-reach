# Visual standard: Cold Steel

How Astral Reach looks, for anyone building UI ([0118](../lore/decisions/0118-cold-steel-visual-identity.md)). The tokens are in `apps/web/src/styles/tokens.css`; the dev tokens page (`/dev/tokens`, dev builds) shows every color, type role and contrast pair.

> Humanity has industrialized the stars. Its technology is old, refined, standardized and powerful. Its empire is wealthy enough to decorate its machinery with gold, but disciplined enough to build it from steel.

## Principles

1. **Steel is identity.** Cold, precise, manufactured.
2. **Silver is information.** Players act through silver type, controls and structure.
3. **Gold is significance.** Exceptional importance, imperial authority, achievement.
4. **Darkness is atmosphere.** The universe is the environment the interface sits in.
5. **Light is earned.** Brightness means activity, energy, discovery or importance.

## Color

Use semantic tokens (`--color-*`), never scale tokens or raw values, in components.

| Use | Token | Value |
|---|---|---|
| App background | `--color-bg-0` | Vacuum 950 `#080B10` |
| Shell, navigation | `--color-bg-shell` | Vacuum 900 `#0A0E14` |
| Standard panel | `--color-bg-1` | Vacuum 800 `#10161E` |
| Elevated (modals) | `--color-bg-elevated` | Vacuum 700 `#151D27` |
| Controls | `--color-bg-2` | Vacuum 600 `#1B2530` |
| Hover | `--color-bg-3` | Vacuum 500 `#222E3A` |
| Selected | `--color-bg-selected` | Steel 800 `#2B3947` |
| Inputs | `--color-bg-input` | Vacuum 950 |
| Titles | `--color-text-display` | Steel 50 `#EDF3F7` |
| Primary text | `--color-text` | Steel 100 `#DCE5EC` |
| Interface text | `--color-text-body` | Steel 300 `#A8B7C5` |
| Secondary text | `--color-text-muted` | Steel 400 `#8B9DAE` |
| Large or nonessential text | `--color-text-tertiary` | Steel 500 `#708397` |
| Interactive (silver) | `--color-primary` | Steel 300 |
| Focus ring | `--color-focus` | Steel 200 `#C5D1DC` |
| Card borders | `--color-border` | Steel 700 `#435668` |
| Control outlines | `--color-border-strong` | Steel 500 (3:1 everywhere) |
| Gold accent | `--color-accent` | Gold 300 `#D1B777` |
| Gold trim | `--color-border-accent` | Gold 500 `#B89A5B` |
| Success, warning, danger, info | `--color-success` … | Signal green, amber, red, ice |
| A.R.I. | `--color-ari` | Gold 300 |
| Nutrillium | `--color-nutrillium` | NT refined `#91BBC4` |

**Distribution** (targets, not pixel rules): deep space and backgrounds 55%, steel surfaces 25%, silver information 12%, gold 6%, signal and special colors 2%.

**Gold vs. amber.** Gold is valuable or important (a rare discovery). Amber is caution (a low reserve). Red is danger, green is healthy, ice is informational.

**A.R.I. is gold; the interface isn't.** The command interface belongs to the Commander, not to A.R.I., so it stays silver whatever their stance.

## Typography

| Role | Face | Token |
|---|---|---|
| Game title, A.R.I. identity, major milestones, marketing hero | Orbitron Bold / SemiBold | `--font-display` |
| Menus, section and panel headings, navigation, buttons, resource titles and values, contract headings | Oxanium SemiBold / Medium | `--font-interface` |
| Narrative, diplomacy, contract descriptions, tooltips, settings, body | IBM Plex Sans Regular | `--font-body` |
| Coordinates, research, genetics, ship identifiers, transactions, classified metadata | IBM Plex Mono | `--font-data` |

- Headings, navigation, buttons and labels are tracked uppercase (`--tracking-*`); body text is sentence case. Write the text normally and let CSS uppercase it, so screen readers read words, not letters.
- Distinguish text by brightness and weight, not by giving each category a color.
- Narrative stays fully readable: Plex Sans, `--color-text`, relaxed line height, on an opaque or 90–95% surface.

## Shape, detail and motion

- **Panels:** one-pixel steel borders; important panels clip a corner (`--clip-corner`); ordinary cards stay square. Barely rounded (`--radius-*`).
- **Detailing (engineered):** thin silver dividers, small gold registration marks, occasional diagonal hatch marks and corner brackets. Decoration never reduces information density.
- **Gradients and glows** belong on structure, emblems and exceptional displays, never on body text. Strong glows only for earned moments: jump drive activation, milestones, discoveries, A.R.I. notices.
- **Motion (calm):** short fades and slides (`--duration-*`); everything stops under reduced motion.
- **Icons:** thin engineered line icons, in-house SVG, always with text.
- **Bars and menus** ([0120](../lore/decisions/0120-account-menu-and-insignia.md)): a bar holds the brand and one control, never a row of links. Account destinations live in the account menu, a sidebar that slides in from the right; destructive actions in it (Sign out) use the danger button.

## Voice

- **Controls** use plain words: "Sign in", "Create account", "Save".
- **Headings and flavor** use the world's voice: "Commander authentication", "Uplink established".
- Glossary terms exactly, everywhere ([glossary](../lore/glossary.md)).

## Do and avoid

**Do:** silver as the default interactive color; nearly black backgrounds; depth through surface elevation; neutral ordinary information; gold for significance; readable narrative panels; consistent color meanings.

**Avoid:** yellow as a brand color; saturated cyan everywhere; white panels; purple-blue gradients on cards; gold paragraphs; constant neon glows; heavy glass on text-heavy panels; faction colors in neutral interfaces; decoration that hurts readability.

## Accessibility

0092 stands: WCAG AA text contrast (4.5:1; 3:1 for large text and control boundaries), visible keyboard focus, reduced motion respected, and meaning never by color alone. `styles.test.ts` checks every declared pair.
