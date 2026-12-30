# Decision Records

Each significant design or technical decision gets a numbered, append-only record: `NNNN-short-title.md` (e.g. `0001-platform-and-client.md`).

Never edit a past decision's substance. To change one, write a new record that supersedes it and update the old record's status.

## Template

```markdown
# NNNN — Title

Status: Proposed | Accepted | Superseded by NNNN
Date: YYYY-MM-DD
Area: Design | Technical | Lore

## Context
What question or problem forced this decision? (Link to open-questions.md item if any.)

## Decision
What we chose, stated plainly.

## Alternatives considered
What else was on the table and why it lost.

## Consequences
What this commits us to, enables, or rules out. Which canon docs it affects.
```

## Index

| # | Title | Area | Status |
|---|-------|------|--------|
| 0001 | [Browser-based 2D client, no game engine](0001-browser-2d-client.md) | Technical | Accepted |
| 0002 | [Time model: active sessions plus real-time timers](0002-time-model.md) | Design + Technical | Accepted |
| 0003 | [Single-player PVE first, multiplayer as a later expansion](0003-multiplayer-scope.md) | Design + Technical | Superseded by 0005 |
| 0004 | [Seeded, on-demand procedural generation with stored changes](0004-seeded-generation.md) | Technical | Accepted |
| 0005 | [PVE-first shared galaxies with rare player encounters](0005-shared-galaxy-pve.md) | Design + Technical | Accepted, amended by 0012 |
| 0006 | [Tech stack: TypeScript end to end](0006-tech-stack.md) | Technical | Accepted, completed by 0031, amended by 0075 |
| 0007 | [One galaxy per seed, 25 Commanders maximum](0007-galaxy-capacity.md) | Design + Technical | Accepted, amended by 0009 |
| 0008 | [Monetization principles (model deferred)](0008-monetization-principles.md) | Design + Business | Accepted |
| 0009 | [Galaxy lifecycle and player encounters](0009-galaxy-lifecycle-and-encounters.md) | Design + Technical | Accepted, amended by 0010, 0011, completed by 0096 |
| 0010 | [Permanent galaxies and neglect decay](0010-permanent-galaxies-neglect-decay.md) | Design | Accepted, completed by 0096 |
| 0011 | [Home world and hold strength](0011-home-world-and-hold-strength.md) | Design | Accepted, amended by 0014, 0029 |
| 0012 | [Free-text communication with comms range](0012-commander-communication.md) | Design + Technical | Accepted, completed by 0087 |
| 0013 | [Time scale: 1 real day = 1 game year](0013-time-scale.md) | Design + Technical | Accepted, completed by 0104 |
| 0014 | [Founding the home world](0014-founding-the-home-world.md) | Design | Accepted |
| 0015 | [Succession of command](0015-succession-of-command.md) | Design | Accepted, amended by 0019, completed by 0084 |
| 0016 | [Nutrillium as the resource behind all travel](0016-nutrillium-and-travel.md) | Design + Lore | Accepted, amended by 0017, completed by 0102 |
| 0017 | [In-system vs. interstellar travel, and the broken jump drive](0017-travel-and-jump-drive.md) | Design | Accepted, amended by 0036, 0068, completed by 0101 |
| 0018 | [Nutrillium ore and refining](0018-nutrillium-ore-and-refining.md) | Design + Lore | Accepted, amended by 0032, completed by 0060, completed by 0102 |
| 0019 | [Commander death and successor choice](0019-commander-death-and-successors.md) | Design | Accepted, amended by 0036, completed by 0081, 0084 |
| 0020 | [Founding before or after repairing the jump drive](0020-early-founding.md) | Design | Accepted |
| 0021 | [The opening arc: repairing the jump drive](0021-opening-arc.md) | Design | Accepted, completed by 0056, completed by 0101 |
| 0022 | [Recovering from stranding](0022-stranding-recovery.md) | Design | Accepted, amended by 0062, completed by 0086 |
| 0023 | [The vessel's departments](0023-departments.md) | Design | Accepted, amended by 0024, 0040, completed by 0101 |
| 0024 | [Three additional departments](0024-additional-departments.md) | Design | Accepted, amended by 0040 |
| 0025 | [Story spine and milestone progression](0025-story-spine-and-milestones.md) | Lore + Design | Accepted, amended by 0066, completed by 0081, completed by 0101 |
| 0026 | [A.R.I. alignment and freedom of path](0026-ari-alignment-and-player-freedom.md) | Design + Lore | Accepted, amended by 0036 |
| 0027 | [A.R.I.'s physical presence, default orders, and defection](0027-ari-presence-and-defection.md) | Design | Accepted, amended by 0032, completed by 0080, completed by 0101 |
| 0028 | [Factions and one favor system](0028-factions-and-unified-favor.md) | Design | Accepted, amended by 0032, 0033, completed by 0080 |
| 0029 | [The favor system](0029-favor-system.md) | Design | Accepted, amended by 0033, 0036, 0049, 0062, 0071, completed by 0082, 0099 |
| 0030 | [Living NPC factions: seeded history plus reactions](0030-living-npc-factions.md) | Design + Technical | Accepted |
| 0031 | [Hosting: Render and MongoDB Atlas](0031-hosting.md) | Technical | Accepted, amended by 0036, 0117 |
| 0032 | [Six layers of life, and Enclaves](0032-life-layers-and-enclaves.md) | Design + Lore | Accepted, completed by 0085 |
| 0033 | [Who holds favor, internal factions, and Commanders](0033-favor-holders-and-internal-factions.md) | Design | Accepted, amended by 0034, completed by 0079 |
| 0034 | [Opinions of Commanders](0034-opinions-of-commanders.md) | Design | Accepted |
| 0035 | [AI characterization: the seed decides, AI writes](0035-ai-characterization.md) | Design, Technical | Accepted, completed by 0083, amended by 0093 |
| 0036 | [Quick resolutions, batch 1](0036-quick-resolutions-batch-1.md) | Design, Lore | Accepted, amended by 0037 |
| 0037 | [Earth's climate and location](0037-earth-climate-and-location.md) | Lore | Accepted |
| 0038 | [Resources and materials](0038-resources-and-materials.md) | Design | Accepted, amended by 0040, 0072, completed by 0102 |
| 0039 | [Currency and trade value](0039-currency-and-trade-value.md) | Design | Accepted, amended by 0071, 0077 |
| 0040 | [Food, medical supplies, and the Logistics department](0040-food-medicine-logistics.md) | Design | Accepted, amended by 0045 |
| 0041 | [Disease and medicine](0041-disease-and-medicine.md) | Design | Accepted, amended by 0071, 0078 |
| 0042 | [Medical numbers and edge cases](0042-medical-numbers.md) | Design | Accepted, amended by 0045, 0062, 0063 |
| 0043 | [Material list size](0043-material-list-size.md) | Design | Accepted, amended by 0044 |
| 0044 | [Material list additions](0044-material-list-additions.md) | Design | Accepted, amended by 0045 |
| 0045 | [From ship to civilization](0045-ship-to-civilization.md) | Design | Accepted, amended by 0046, 0066 |
| 0046 | [Logistics timing and alien nutrition](0046-logistics-timing-and-alien-nutrition.md) | Design | Accepted |
| 0047 | [Starting inventory and the pressure to found](0047-starting-inventory.md) | Design | Accepted, amended by 0049, 0062 |
| 0048 | [Food guarantee for the opening](0048-food-guarantee.md) | Design | Accepted |
| 0049 | [The NT-7 clock and the offline safeguard](0049-nt7-clock-and-offline-safeguard.md) | Design | Accepted, amended by 0062 |
| 0050 | [Can the vessel be lost?](0050-losing-the-vessel.md) | Design | Accepted, amended by 0062 |
| 0051 | [Development workflow, dev tools, and testing](0051-dev-workflow-and-testing.md) | Technical | Accepted, completed by 0076 |
| 0052 | [Authentication and accounts](0052-authentication-and-accounts.md) | Technical, Design | Accepted, amended by 0053 |
| 0053 | [In-house authentication, and an 18+ age limit](0053-in-house-auth-and-age-limit.md) | Technical, Design | Accepted, completed by 0087, amended by 0091 |
| 0054 | [Exploring a system, and what limits the vessel](0054-exploring-a-system.md) | Design | Accepted, amended by 0078, completed by 0100 |
| 0055 | [How departments run tasks](0055-department-mechanics.md) | Design | Accepted, amended by 0062, completed by 0097 |
| 0056 | [Jump drive repair details](0056-jump-drive-repair.md) | Design | Accepted, completed by 0088 |
| 0057 | [The arrival derelict](0057-the-arrival-derelict.md) | Design + Lore | Accepted, amended by 0058; defenses settled by 0059 |
| 0058 | [Consequences of the derelict choice](0058-derelict-choice-consequences.md) | Design | Accepted |
| 0059 | [Combat](0059-combat.md) | Design + Technical | Accepted, completed by 0089 |
| 0060 | [Refining Nutrillium (and other materials)](0060-refining.md) | Design + Lore | Accepted, completed by 0102 |
| 0061 | [No unwinnable states](0061-no-unwinnable-states.md) | Design + Technical | Accepted |
| 0062 | [No-win audit: floors and ways out](0062-no-win-audit-floors.md) | Design + Technical | Accepted |
| 0063 | [Genetics: the department, hybrids, and engineered pathogens](0063-genetics.md) | Design + Lore | Accepted, extended by 0064, amended by 0071, 0078 |
| 0064 | [Nutrillium hybrids](0064-nutrillium-hybrids.md) | Design + Lore | Accepted |
| 0065 | [The home world](0065-the-home-world.md) | Design + Lore | Accepted, amended by 0078 |
| 0066 | [Milestones](0066-milestones.md) | Design + Lore | Accepted, amended by 0068, 0077, completed by 0098 |
| 0067 | [Hands-on play: the Commander does, not waits](0067-hands-on-play.md) | Design principle | Accepted, amended by 0078 |
| 0068 | [Logistics and fold currents](0068-logistics.md) | Design + Lore | Accepted |
| 0069 | [Structures and colony building](0069-structures-and-colony-building.md) | Design | Accepted, amended by 0070 |
| 0070 | [The colony simulation](0070-colony-simulation.md) | Design | Accepted |
| 0071 | [Missions, Contracts, Galactic Appeals and Requests](0071-missions-and-contracts.md) | Design | Accepted |
| 0072 | [Plunder, raids and wealth-driven attacks](0072-plunder-and-raids.md) | Design | Accepted |
| 0073 | [Regrowth](0073-regrowth.md) | Design + Lore | Accepted |
| 0074 | [The master material list](0074-master-material-list.md) | Design + World | Accepted |
| 0075 | [Nx monorepo](0075-nx-monorepo.md) | Technical | Accepted |
| 0076 | [Version control, ticketing and the development loop](0076-version-control-and-ticketing.md) | Technical + Process | Accepted, completed by 0090, 0105, 0106, 0115 |
| 0077 | [Trade between Commanders, and how trades are carried out](0077-trade.md) | Design + Lore | Accepted |
| 0078 | [Puzzle layers for surveying, terraforming, genetics and medicine](0078-puzzle-layers.md) | Design | Accepted, completed by 0100 |
| 0079 | [Internal factions](0079-internal-factions.md) | Design + Lore | Accepted, completed by 0099 |
| 0080 | [The line of defection](0080-the-line-of-defection.md) | Design + Lore | Accepted |
| 0081 | [Commander style: conduct, pursuit and reputation](0081-commander-style.md) | Design + Lore | Accepted |
| 0082 | [Collapse, recovery, and what becomes of a civilization](0082-collapse-and-retirement.md) | Design + Lore | Accepted |
| 0083 | [AI model, calls and spending caps](0083-ai-model-and-spending.md) | Technical + Business | Accepted |
| 0084 | [Succession details and NT-7 longevity](0084-succession-details.md) | Design + Lore | Accepted |
| 0085 | [Uplift](0085-uplift.md) | Design + Lore | Accepted |
| 0086 | [Distress beacons](0086-distress-beacons.md) | Design | Accepted |
| 0087 | [Chat safety](0087-chat-safety.md) | Design + Technical | Accepted |
| 0088 | [The rest of the repair pool](0088-repair-pool.md) | Design | Accepted |
| 0089 | [Forces and the battle log](0089-forces-and-battle-log.md) | Design + Technical | Accepted |
| 0090 | [How the first batch of tickets is written](0090-ticket-writing-process.md) | Process | Accepted, amended by 0101 |
| 0091 | [No custom domain yet: one site through a same-origin route](0091-no-custom-domain-yet.md) | Technical | Accepted, amended by 0117 |
| 0092 | [Web client conventions](0092-web-client-conventions.md) | Technical + Design | Accepted, amended by 0118 |
| 0093 | [Template text isn't stored; only AI text is](0093-template-text-storage.md) | Technical | Accepted |
| 0094 | [Galaxy shape, scale and generation scope](0094-galaxy-shape-and-generation.md) | Design + Technical | Accepted |
| 0095 | [Life generation: amounts, archetypes and history](0095-life-generation.md) | Design + Technical | Accepted |
| 0096 | [Galaxy lifecycle details](0096-lifecycle-details.md) | Design + Technical | Accepted |
| 0097 | [Department details](0097-department-details.md) | Design | Accepted |
| 0098 | [Milestone numbers and the Translocator](0098-milestone-numbers-and-the-translocator.md) | Design | Accepted, amended by 0125 |
| 0099 | [Favor numbers and fading](0099-favor-numbers.md) | Design | Accepted |
| 0100 | [Surveying details](0100-surveying-details.md) | Design + Technical | Accepted |
| 0101 | [Finishing the tickets, and defaults for the remaining gaps](0101-finishing-the-tickets-and-defaults.md) | Process + Design | Accepted |
| 0102 | [The Nutrillium ladder](0102-the-nutrillium-ladder.md) | Lore + Design | Accepted |
| 0103 | [Defaults chosen while writing E14–E37](0103-defaults-from-ticket-writing.md) | Design + Technical | Accepted |
| 0104 | [The game calendar](0104-game-calendar.md) | Design + Technical | Accepted |
| 0105 | [Done tickets move to docs/tickets/done/](0105-done-tickets-folder.md) | Process | Accepted |
| 0106 | [Claude merges tickets with nothing to walk](0106-self-merge-until-walkable.md) | Process | Superseded by 0115 |
| 0107 | [Development database on Atlas](0107-development-database-on-atlas.md) | Technical | Accepted |
| 0108 | [First API deploy: Render free tier and Atlas access](0108-first-api-deploy.md) | Technical | Accepted |
| 0109 | [Email sign-up that reveals nothing, and password handling](0109-email-sign-up-and-passwords.md) | Technical | Accepted |
| 0110 | [Email: a dev outbox now, the provider later](0110-email-provider-deferred.md) | Technical | Accepted |
| 0111 | [Dev sign-in routes answer only this machine](0111-dev-sign-in-routes-loopback-only.md) | Technical | Accepted |
| 0112 | [System actions mark Commanders ownerless](0112-system-actions-and-ownerless-commanders.md) | Technical | Accepted |
| 0113 | [Dev accounts, and the only password-free sign-in](0113-dev-accounts-and-password-free-sign-in.md) | Technical | Accepted |
| 0114 | [Trust proxy hops on Render: 3](0114-trust-proxy-hops-on-render.md) | Technical | Accepted |
| 0115 | [Claude finishes whole epics](0115-epic-track.md) | Process | Accepted |
| 0116 | [New text types render with the version that introduced them](0116-new-text-types-in-pinned-galaxies.md) | Technical | Accepted |
| 0117 | [The API serves the web app on Render](0117-api-serves-the-web-app.md) | Technical | Accepted |
| 0118 | [Visual identity: Cold Steel](0118-cold-steel-visual-identity.md) | Technical, Design | Accepted |
| 0119 | [Command Depths: Overview, Focus, Detail](0119-command-depths.md) | Design | Accepted |
| 0120 | [The account menu and the Insignia](0120-account-menu-and-insignia.md) | Design, Technical | Accepted |
| 0121 | [Insignia unlocks and the builder](0121-insignia-unlocks-and-builder.md) | Design | Accepted |
| 0122 | [Sound effects](0122-sound-effects.md) | Design, Technical | Accepted |
| 0123 | [A living sign-in backdrop](0123-living-sign-in-backdrop.md) | Design | Accepted |
| 0124 | [Radial space dust, and committing the sound files](0124-radial-dust-and-sound-files.md) | Design, Technical | Accepted |
| 0125 | [System Network's Development path at level 3](0125-system-network-development-level.md) | Design | Accepted |
