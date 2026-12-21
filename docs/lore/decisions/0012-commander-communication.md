# 0012 — Free-text communication with comms range

Status: Accepted, completed by [0087](0087-chat-safety.md)
Date: 2026-12-10
Area: Design + Technical
Amends: [0005](0005-shared-galaxy-pve.md) (the asynchronous-only rule now covers gameplay actions, not communication)

## Context
Open question Q19. The developer wants Commanders to talk to each other in real time with free text, through a chat window. How far chat reaches starts small and grows as a player unlocks more.

## Decision
- **Free-text chat between Commanders.** Messages arrive live when both are online, and are stored and delivered later when the recipient is offline.
- **Comms range:** a Commander can only chat with Commanders within their comms range. It starts at **system** range and grows through unlocks. (The exact steps and what counts as "within range" are TBD.)
- **Chat never changes game state.** No gameplay actions happen through chat. Because of this, live chat doesn't break the asynchronous-gameplay rule from 0005, which now covers gameplay actions only.
- **Technical approach at launch:** messages are stored in MongoDB and delivered by **polling** (a few seconds of delay). This fits the stateless API rule. Push delivery (WebSockets or a managed realtime service) needs its own decision later.
- **Minimum moderation before launch:** block or mute, report, rate limits, and a message retention policy.

## Alternatives considered
- **Structured diplomacy only:** less moderation work, but loses the social side the developer wants.
- **Galaxy-wide chat from the start:** removes the rarity of contact and reveals everyone immediately.
- **WebSockets from day one:** needs always-on connections, which goes against [0006](0006-tech-stack.md)'s stateless API.

## Consequences
- Because of comms range, early-game chat reaches nobody, which fits the geographic rarity in [0009](0009-galaxy-lifecycle-and-encounters.md).
- **Proposed, not yet accepted:** receiving a message from an uncontacted Commander counts as **detection** in the encounter stages, so a broadcast can reveal you. (Accepted in [0087](0087-chat-safety.md): the first message is a Hail.)
- Storing player messages means the game needs a privacy policy and terms of service before launch.
