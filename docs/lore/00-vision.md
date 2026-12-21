# Vision

Status: Draft

## Pitch

**Astral Reach** is a persistent, procedurally generated galactic civilization simulator played in the browser. You don't play a character. You guide the rise of a new branch of human civilization, starting from a single expedition vessel.

It's a **PVE-first** game in **shared galaxies**. Most play is the Commander dealing with the galaxy itself, including civilizations the game controls. Other Commanders live in the same vast galaxy, and finding one is a rare, memorable event that can lead to diplomacy, cooperation, or conflict ([0005](decisions/0005-shared-galaxy-pve.md)).

## How it plays

- **2D strategy in the browser:** flat maps and HUD modules, no avatar ([0001](decisions/0001-browser-2d-client.md)).
- **Session-based, with timers that run while you're away:** active play sessions of 2–4 hours. Long operations such as surveys run on real-world timers that finish whether you're logged in or not ([0002](decisions/0002-time-model.md)).

## The opening

Earth can no longer sustain humanity. The **Astral Reach Institute (A.R.I.)**, a vast, self-serving intergalactic empire, has launched a mass **exodus**: thousands of ships sent to the stars, their crews and passengers in cryostasis ([story spine](story/story-spine.md)).

The player wakes from cryosleep as **Commander** of one of those ships, an **expedition vessel**. They have a crew organized into **departments**, ready to act on their orders. The vessel has arrived in a random **system**, in a random **sector**, of a random **galaxy**.

There is no map yet and no colony. There is only the ship, the crew, and the unknown.

Everything humanity does among the stars runs on **Nutrillium**, a substance discovered by the Astral Reach Institute (A.R.I.). Nutrillium-8 drives ships near light speed; Nutrillium-9 shortens the distances between stars. Finding it decides how far a civilization can reach ([lore](story/nutrillium.md)).

## The arc

The player's overarching goal is to establish humanity's newest foothold, growing outward in widening rings:

1. **The arrival system** — survey and understand the starting system.
2. **Neighboring systems** — reach and explore the first systems beyond.
3. **The sector** — expand through nearby space.
4. **The galaxy** — extend the civilization's reach across the surrounding expanse.

Along the way, the civilization grows through **20–25 milestones**, from a shipload of sleepers to a **Galactic Empire** ([milestones](mechanics/milestones.md)).

## Player fantasy

- *Your kind of Commander.* A.R.I. is what it is. Whether the player leads as a diplomat, a tyrant, or an explorer is up to them.

- *Command, not control.* The player gives direction through their departments and crew; they don't pilot or walk around.
- *A legacy, not a lifetime.* Command passes from Commander to Commander; the player is the line of command, and a successor has to earn their standing ([0015](decisions/0015-succession-of-command.md)).
- *Builder of something lasting.* What the player builds is saved permanently, and their galaxy keeps moving between sessions.
- *Explorer of the unknown.* Every galaxy, sector, and system is generated — no two starts are alike.

## Design pillars (draft)

1. **Persistence:** the galaxy remembers everything, and time keeps passing in it; player actions leave lasting marks.
2. **Procedural discovery:** content is generated, and the joy is in uncovering it.
3. **Civilization over avatar:** the unit of play is a growing civilization, not a hero.
4. **Scale through stages:** the game grows from one ship to a galaxy, and new systems open up at each stage. It stays one game with one interface: the ship's departments grow into a civilization's government, new departments appear when the need does, and the Commander's role shifts from giving tasks to setting policy ([0045](decisions/0045-ship-to-civilization.md)).
5. **Shared but vast:** other Commanders are out there, but rarely nearby. Distance and timing make sure of it. Meeting one is an event, foreshadowed by traces, never routine ([0005](decisions/0005-shared-galaxy-pve.md), [0009](decisions/0009-galaxy-lifecycle-and-encounters.md)).
6. **No single right path:** the player chooses whether to support A.R.I. or break away, how to rule, and what to pursue. Every major choice has real risks and rewards; no path is the correct one ([0026](decisions/0026-ari-alignment-and-player-freedom.md)).

## Non-goals (draft)

- Not a character-action or first-person game.
- No 3D rendering or game engine.
- No real-time multiplayer. All player interaction is asynchronous.
- Not a PVP-focused game. PVP exists but is rare and never the main loop.
- *(More to be defined.)*
