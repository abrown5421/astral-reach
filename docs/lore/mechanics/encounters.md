# Encounters

Status: Canon (numbers provisional)
Decisions: [0005](../decisions/0005-shared-galaxy-pve.md), [0009](../decisions/0009-galaxy-lifecycle-and-encounters.md), [0011](../decisions/0011-home-world-and-hold-strength.md), [0012](../decisions/0012-commander-communication.md)

How a Commander's civilization meets and deals with others. **One system covers Enclaves, A.R.I., and other Commanders.** Where they differ, it's noted here.

Relationships, treaties, and war are between **factions** (the political layer: A.R.I., NPC empires, Commanders' civilizations), per [0028](../decisions/0028-factions-and-unified-favor.md). Standing with Enclaves and factions is tracked as **favor** ([factions and favor](factions-and-favor.md)). **There is no favor between Commanders:** relationships with other Commanders run only through the relationship states below ([0033](../decisions/0033-favor-holders-and-internal-factions.md)).

## Stages of an encounter

1. **Traces:** signs another civilization exists nearby, found before meeting it: survey beacons, probes, worked-over planets, signals, ruins. Because changes are public, traces of other Commanders appear naturally from what they've done.
2. **Detection:** the Commander's departments confirm an active civilization and roughly where it is. Hearing a distress beacon detects its sender, one way ([0086](../decisions/0086-distress-beacons.md)).
3. **First Contact:** a dedicated event. The Commander chooses to **hail**, **observe** (gather information, stay unnoticed for now), or **stay hidden**.
4. **Relationship:** an ongoing diplomatic state (below).

## Relationship states

`Unknown → Contacted → Peace | Treaty | Alliance | Rivalry | War`

Rules ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md)): treaties need both sides to accept; Rivalry forbids attacks; war follows the declaration delay; peace comes by treaty.
- **Treaties** are structured agreements picked from a set list (non-aggression, chart sharing, trade, mutual defense). Free-text talk happens through [communication](#communication), which never changes game state.
- **Rivalry** is hostile but not at war: competing for territory, no attacks allowed.

## War

- A Commander can declare war on any civilization they've **contacted**.
- Hostile actions are allowed only after a **declaration delay** of **24–48 hours** *(provisional)*. The defender is notified right away.
- **Standing orders:** the Commander sets ahead of time how departments respond to threats (e.g. defend the colony, retreat survey vessels). They take effect when the Commander is offline.
- Combat is resolved by the simulation from the forces, positions, orders and doctrine involved. No live control. See [combat](combat.md) ([0059](../decisions/0059-combat.md)).
- **No PVP until founding plus a grace period** (about 7 real days, provisional), and attacking a much weaker civilization costs favor.

## Loss limits

- The **home world** can never be taken or destroyed ([0011](../decisions/0011-home-world-and-hold-strength.md)).
- Every other holding has a **hold strength** that falls with distance from the home world: moons and planets in the home system are hardest to take, holdings in other sectors are easiest.
- Attacks (and [neglect decay](../world/galaxy-lifecycle.md#neglect-decay)) remove the weakest holdings first.
- Losing a war never ends a Commander's game.

## Communication

*(See [0012](../decisions/0012-commander-communication.md) and [0087](../decisions/0087-chat-safety.md).)*
- Commanders can chat in **free text**. Messages arrive live when both are online, and are delivered later otherwise.
- Chat only reaches Commanders within the sender's **comms range**. It starts at system range and grows through unlocks.
- Chat never changes game state. Agreements become real only through treaties.
- Each player picks a **Comms Setting**: Open, Contacts only (the default) or Off.
- The first message to an uncontacted Commander is a **Hail**: one short message until they reply or 24 hours pass. Receiving a Hail counts as **detection** of the sender. There's no limit on how many Commanders you can Hail; **Hail Spam** is handled by reports.
- One-to-one conversations plus an **Alliance Channel**; no public channels.
- Safety: block (per account, across galaxies), mute, a slur blocklist, an optional profanity filter, no clickable links, rate limits, and reports reviewed by a human in the **Moderation Queue**, with a sanction ladder up to a **Chat Ban**. Messages are kept about 90 days.

## Reasons to cooperate

Cooperation should usually be worth more than conflict:
- **Shared star charts:** exploration data that saves the other side time and risk.
- **Regional resources:** some resources exist only in certain regions, which makes trade worthwhile. Trade between Commanders, trade hubs and standing agreements: [0077](../decisions/0077-trade.md).
- **Galaxy-scale PVE threats:** challenges that are easier with allies.

## Players vs NPCs

Unclassified Life (ULs, "Ferals") isn't part of diplomacy: it holds no favor and has a fixed disposition (Hostile, Neutral, Friendly). See [life and civilizations](../world/life-and-civilizations.md#unclassified-life-uls).

| Aspect | Enclave | Other Commander |
|--------|---------|-----------------|
| Decisions made by | The game's AI | A person, asynchronously |
| Traces | Generated | Come from that Commander's actual changes |
| Loss limits | TBD per NPC type | Always apply |
| Chat | n/a (or scripted messages) | Free text within comms range |
| Neglect decay | n/a | See [galaxy lifecycle](../world/galaxy-lifecycle.md#neglect-decay) |
