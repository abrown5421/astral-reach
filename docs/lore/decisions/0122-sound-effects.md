# 0122 — Sound effects

Status: Accepted, amended by [0124](0124-radial-dust-and-sound-files.md) (files committed on the developer's permission; a length cap per cue)
Date: 2026-12-29
Area: Design, Technical

## Context
The developer wants in-game actions and events to have sound effects; for example, a Hail should come with a sound. Music is a separate, later topic. In December 2026 Claude proposed a list of 50 sounds, each with a file name. The developer collected MP3s for 37 of them in a local sound bank. This record settles how the web client plays them. The developer asked for the sounds; where canon was silent, Claude chose the defaults below, recorded here for review.

## Decision
- **Sound effects are presentation only.** The web client plays them; the sim and the API know nothing about them. No rule reads a sound, a setting or whether one played (architecture rules 1 and 2). Nothing about sound is sold (shared-galaxy rule 6).
- **Sound Cues.** Every sound the client can play is a named **Sound Cue** in one catalog in `apps/web`. A cue's name is its file name without `.mp3` (`notify-hail`). Each cue has a category, a base volume, a priority and, optionally, a fallback cue.
- **Categories.** Three, each with its own volume:
  - **Interface** (`ui-`): presses, toggles, panels, and the server accepting or rejecting a command;
  - **Notifications** (`notify-`): notices, Hails, messages, warnings;
  - **Events** (every other prefix): game events such as jumps, discoveries, battles and milestones.
- **Playback.** The browser's built-in Web Audio API; no new dependency. A file is fetched and decoded the first time its cue plays, then kept. Browsers keep audio locked until the player's first click or key press, so nothing plays before that.
- **Missing files fall back.** A cue whose file doesn't exist yet plays its fallback cue, or nothing if it has none. Adding the file later makes the cue play its own sound with a one-line catalog change.
- **When cues play.**
  - **Interface** cues play on the player's own action: the press, toggle or open itself. A command plays `ui-confirm` when the server accepts it and `ui-error` when it's rejected. A command may name a more specific cue (plotting a course plays `travel-plot-course`).
  - **Event** and **Notification** cues play when the client first learns of the event: in a command's answer or a refreshed view. Timers resolve lazily (0002), so that's the moment the player sees it, not the game time it happened.
  - **Many events at once** (one answer, or the "While you were away" report) play one cue, the highest-priority one, not one per event.
  - **Each event kind names its cue** where the client describes the kind (its feed text), or says it's silent. New kinds can't skip the choice.
  - **Limits.** The same cue plays at most once per 150 ms, and at most four sounds overlap. A higher-priority cue takes a busy slot from a lower one.
  - **A hidden tab** still plays Notifications (so a Hail is heard), but not Interface or Events.
- **Sound never carries meaning alone.** Every cue goes with visible text or a visible change, so a muted player misses nothing (0092's accessibility baseline).
- **Settings.**
  - Sound is **on by default**, master volume 60%, each category at 100%.
  - The player can mute, and set master and per-category volumes.
  - Settings are kept **per browser** (local storage), not on the account. They're a device preference, so there's nothing to store, version or sync in the API.
  - Controls live in a **Sound** section of the Account page, plus a mute toggle in the account sidebar, so it's reachable everywhere (0120: no new bar links).
- **Files and credits.**
  - Files live in `apps/web/public/sounds/`, served by the API with the web app (0117). The web app's content security policy already allows same-origin fetches.
  - **The repository is public, so every file's license must allow redistribution in it and use in a game:** CC0, CC BY with credit, or a license that explicitly allows redistributing the files themselves. Many paid "royalty-free" licenses forbid sharing the raw files and don't qualify.
  - A credits file lists each file's source, author and license. A file without a known qualifying license isn't committed.
  - No sounds from existing games, films or shows (for example, a franchise's signature effects).
- **The cue catalog.** P1 cues are the ones a player hears every session. "No file" cues are missing from the sound bank and use their fallback until a file is added.

| Cue | Category | Plays when | File | Fallback |
|---|---|---|---|---|
| `ui-click` | Interface | A button is pressed or an item selected | Yes | |
| `ui-toggle` | Interface | A tab, switch or checkbox changes | Yes | |
| `ui-panel-open` | Interface | A panel, dialog or sidebar opens | Yes | |
| `ui-panel-close` | Interface | A panel, dialog or sidebar closes | Yes | |
| `ui-confirm` | Interface | The server accepts a command | Yes | |
| `ui-error` | Interface | A command is rejected or invalid | Yes | |
| `notify-general` | Notifications | An ordinary notice or toast | Yes | |
| `notify-timer-complete` | Notifications | A timer finishes and its readout arrives | Yes | |
| `notify-warning` | Notifications | Something needs attention (low NT-8, falling favor) | Yes | |
| `notify-critical` | Notifications | Something urgent (an attack coming, a Collapse Crisis warning) | Yes | |
| `notify-hail` | Notifications | Another Commander hails you | Yes | |
| `notify-chat-message` | Notifications | A new message in an open conversation | Yes | |
| `notify-distress-beacon` | Notifications | A Distress Beacon is heard | Yes | |
| `notify-first-contact` | Notifications | A First Contact begins | Yes | |
| `travel-plot-course` | Events | A course is plotted | No | `ui-confirm` |
| `travel-jump-charge` | Events | The jump drive spools up | Yes | |
| `travel-jump` | Events | A jump fires | Yes | |
| `travel-jump-cancel` | Events | A jump is cancelled before it fires | No | `ui-panel-close` |
| `travel-arrive` | Events | The ship arrives in a system | Yes | |
| `travel-in-system-burn` | Events | An in-system trip starts | Yes | |
| `explore-scan` | Events | An orbital scan or probe starts | Yes | |
| `explore-survey-landing` | Events | A ground survey lands | Yes | |
| `explore-discovery` | Events | A body, deposit or site is found | Yes | |
| `puzzle-test-run` | Events | A guess-and-check attempt is submitted | Yes | |
| `puzzle-improved` | Events | A readout beats the previous best | Yes | |
| `puzzle-solved` | Events | A new Process, Route or other artifact is saved | Yes | |
| `industry-build-start` | Events | Construction begins | Yes | |
| `industry-build-complete` | Events | A structure is finished | Yes | |
| `industry-mining` | Events | Mining starts | Yes | |
| `industry-refining` | Events | Refining starts | Yes | |
| `industry-fabricate` | Events | The Fabricator finishes components | Yes | |
| `industry-delivery` | Events | A trade or logistics delivery arrives | Yes | |
| `colony-founded` | Events | A home world or colony is founded | Yes | |
| `colony-terraform-step` | Events | A terraforming step completes | Yes | |
| `diplomacy-treaty-signed` | Events | A treaty is agreed | Yes | |
| `diplomacy-war-declared` | Events | War is declared | No | `notify-critical` |
| `diplomacy-favor-up` | Events | Favor rises a tier | No | `notify-general` |
| `diplomacy-favor-down` | Events | Favor drops a tier | No | `notify-warning` |
| `combat-alert` | Events | A hostile is detected or a battle begins | No | `notify-critical` |
| `combat-weapons-fire` | Events | Weapons fire in a battle readout | No | (silent) |
| `combat-hit` | Events | A ship or position takes a hit | No | `vessel-damage` |
| `combat-decision` | Events | A battle event needs an answer within its window | No | `notify-warning` |
| `combat-victory` | Events | A battle is won | No | `progress-unlock` |
| `combat-defeat` | Events | A battle is lost or a retreat is forced | No | `notify-warning` |
| `ari-transmission` | Events | A message or broadcast from A.R.I. arrives | No | `notify-general` |
| `ari-enforcement` | Events | A.R.I. enforcement pressure rises | No | `notify-warning` |
| `progress-milestone` | Events | A milestone is reached | Yes | |
| `progress-unlock` | Events | Something new unlocks (an Insignia part, a feature, research) | Yes | |
| `progress-succession` | Events | A new Commander takes command | Yes | |
| `vessel-damage` | Events | The vessel takes hull damage | Yes | |

## Alternatives considered
- **HTML audio elements instead of Web Audio:** simpler, but overlapping sounds, per-category volume and quick repeats are unreliable.
- **A sound library (such as Howler):** a new dependency for what the built-in API already does.
- **Settings on the account:** they'd follow the player across devices, but need a schema, an API route and a migration for a device preference.
- **Sound off by default:** quieter for first-time players, but most would never find the sounds. Browsers already block audio until the first click.
- **Silence for missing files:** simpler, but 13 cues, including all of combat, would play nothing.

## Consequences
- Sound effects are epic E39: the catalog and player, the files and credits, settings, interface sounds, and notice and event sounds.
- Feature epics choose an event kind's cue when they add the kind; the catalog above says which cue each one should use.
- Copying the sound bank into the repository waits until every file's license is known.
- Game music is a future topic, with its own decision.
