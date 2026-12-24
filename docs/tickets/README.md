# Ticket board

Tickets for Astral Reach, one file each: `AR-NNNN-short-slug.md`. Rules: [procedures/tickets](../procedures/tickets.md). New tickets start from [the template](TEMPLATE.md). The first batch is written in four passes ([0090](../lore/decisions/0090-ticket-writing-process.md)).


## Writing progress

| Pass | Status |
|------|--------|
| 1. Epic map | Done |
| 2–4. Outlines, full tickets and checks (E01–E13 one epic at a time; E14–E37 in one pass, [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md)) | Done: AR-0001 – AR-0367 |

## Pre-loop checklist (not ticketed)

Done before the loop starts ([0076](../lore/decisions/0076-version-control-and-ticketing.md), [0090](../lore/decisions/0090-ticket-writing-process.md)):

- [x] All tickets written and checked
- [x] Nx workspace scaffolded (npm workspaces, `packages/sim`, `apps/web`, `apps/api`, module boundary lint)
- [x] Node LTS pinned (26); ESLint, Prettier and Vitest configured; Playwright is set up by AR-0062
- [x] Git hooks (`.githooks/commit-msg`, `.githooks/pre-push`, scripts in `tools/`)
- [x] CI (`nx affected`: lint, typecheck, test, build; PR conventions check)
- [x] PR template
- [ ] `git init` and `chore: initial-commit` straight to main

## Epics

Listed in build order: each phase depends mainly on the ones before it. Epic IDs are fixed; tickets are numbered `AR-NNNN` as each epic's outline is approved.

| Epic | Phase | Name | Goal | Canon | Tickets | Writing |
|------|-------|------|------|-------|---------|---------|
| E01 | A. Platform | **Sim foundations** | Seeded RNG, seed hierarchy, game time and the single time-ratio constant, the command framework, the lazy timer engine (`advanceTo`), versioning, the tuning module | [0002](../lore/decisions/0002-time-model.md), [0004](../lore/decisions/0004-seeded-generation.md), [0013](../lore/decisions/0013-time-scale.md), [0051](../lore/decisions/0051-dev-workflow-and-testing.md) | AR-0001 – AR-0012 | Written |
| E02 | A. Platform | **API and persistence** | Express, MongoDB, the galaxy store, the one request path, optimistic concurrency, migrations, error handling | [0006](../lore/decisions/0006-tech-stack.md), [0031](../lore/decisions/0031-hosting.md), [0075](../lore/decisions/0075-nx-monorepo.md) | AR-0013 – AR-0023 | Written |
| E03 | A. Platform | **Accounts and auth** | Email and password, Google and Discord, JWTs with rotated refresh tokens, the age gate, account deletion | [0052](../lore/decisions/0052-authentication-and-accounts.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) | AR-0024 – AR-0038 | Written |
| E04 | A. Platform | **Dev tools** | Dev clock, scenarios, debug panel, production guard, Postman collection, Playwright harness | [0051](../lore/decisions/0051-dev-workflow-and-testing.md) | AR-0039 – AR-0047 | Written |
| E05 | A. Platform | **Web client shell** | Vite, React and RTK; the HUD frame, module navigation, interface stages, sign-in screens, base UI parts, the debug panel screen, the Playwright harness | [0001](../lore/decisions/0001-browser-2d-client.md), [0066](../lore/decisions/0066-milestones.md) | AR-0048 – AR-0062 | Written |
| E06 | A. Platform | **Text and templates** | Characterization from seeded facts, and the template writer every text type falls back on | [0035](../lore/decisions/0035-ai-characterization.md) | AR-0063 – AR-0067 | Written |
| E07 | B. The world | **Galaxy generation** | Sectors, systems, stars, bodies, deposits, starting regions, arrival-system guarantees, A.R.I. Station placement, derelicts and ruins | [0004](../lore/decisions/0004-seeded-generation.md), [0007](../lore/decisions/0007-galaxy-capacity.md), [0037](../lore/decisions/0037-earth-climate-and-location.md), [0043](../lore/decisions/0043-material-list-size.md), [0044](../lore/decisions/0044-material-list-additions.md), [0074](../lore/decisions/0074-master-material-list.md), [0080](../lore/decisions/0080-the-line-of-defection.md), [0088](../lore/decisions/0088-repair-pool.md) | AR-0068 – AR-0080 | Written |
| E08 | B. The world | **Life and civilization generation** | The six layers of life, Enclaves and their traits, seeded NPC history, combat character | [0030](../lore/decisions/0030-living-npc-factions.md), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) | AR-0081 – AR-0090 | Written |
| E09 | B. The world | **Galaxy lifecycle** | Creating galaxies, enrollment, the 25-Commander cap, neglect decay, permanent galaxies | [0007](../lore/decisions/0007-galaxy-capacity.md), [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0010](../lore/decisions/0010-permanent-galaxies-neglect-decay.md) | AR-0091 – AR-0100 | Written |
| E10 | C. The vessel and the opening | **Departments** | Departments, task slots, queues, heads, levels | [0023](../lore/decisions/0023-departments.md), [0024](../lore/decisions/0024-additional-departments.md), [0045](../lore/decisions/0045-ship-to-civilization.md), [0055](../lore/decisions/0055-department-mechanics.md) | AR-0101 – AR-0109 | Written |
| E11 | C. The vessel and the opening | **Milestones** | The milestone engine, unlocks, interface stages; settle Q96 | [0025](../lore/decisions/0025-story-spine-and-milestones.md), [0066](../lore/decisions/0066-milestones.md) | AR-0110 – AR-0117 | Written |
| E12 | C. The vessel and the opening | **Favor and factions** | One favor system, ripples, internal factions, opinions, warnings, Unrest to the Collapse Crisis, Retire Command; settle Q57 | [0028](../lore/decisions/0028-factions-and-unified-favor.md), [0029](../lore/decisions/0029-favor-system.md), [0033](../lore/decisions/0033-favor-holders-and-internal-factions.md), [0034](../lore/decisions/0034-opinions-of-commanders.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0079](../lore/decisions/0079-internal-factions.md), [0082](../lore/decisions/0082-collapse-and-retirement.md) | AR-0118 – AR-0131 | Written |
| E13 | C. The vessel and the opening | **Exploring and surveying** | System map, survey levels, the scan-point puzzle, Survey Charts, Signature Profiles | [0054](../lore/decisions/0054-exploring-a-system.md), [0078](../lore/decisions/0078-puzzle-layers.md) | AR-0132 – AR-0145 | Written |
| E14 | C. The vessel and the opening | **Travel and Nutrillium** | NT behaviors, in-system travel, the jump drive and its stages, stranding and residual ore | [0016](../lore/decisions/0016-nutrillium-and-travel.md), [0017](../lore/decisions/0017-travel-and-jump-drive.md), [0022](../lore/decisions/0022-stranding-recovery.md) | AR-0146 – AR-0153 | Written |
| E15 | C. The vessel and the opening | **Mining, refining and materials** | Extraction, the refining puzzle, Processes, the materials list, regrowth | [0018](../lore/decisions/0018-nutrillium-ore-and-refining.md), [0038](../lore/decisions/0038-resources-and-materials.md), [0060](../lore/decisions/0060-refining.md), [0073](../lore/decisions/0073-regrowth.md), [0074](../lore/decisions/0074-master-material-list.md) | AR-0154 – AR-0162 | Written |
| E16 | C. The vessel and the opening | **Crew survival** | Starting inventory, the food guarantee, hunting, disease and medicine with the pathogen puzzle, the NT-7 clock, the offline safeguard | 0040–0042, 0046–0049, [0078](../lore/decisions/0078-puzzle-layers.md) | AR-0163 – AR-0172 | Written |
| E17 | C. The vessel and the opening | **The opening arc** | Awakening, diagnosis, the 7-part repair pool and its dependencies, story beats, the first jump | [0021](../lore/decisions/0021-opening-arc.md), [0056](../lore/decisions/0056-jump-drive-repair.md), [0088](../lore/decisions/0088-repair-pool.md) | AR-0173 – AR-0180 | Written |
| E18 | D. Combat | **Combat** | Battle engine, phases, doctrine, fog of war, events, hulls and modules, Ship Designs, ground units, defenses, crew and upkeep, Captains, the Battle Log and 2D viewer, hacking | [0059](../lore/decisions/0059-combat.md), [0089](../lore/decisions/0089-forces-and-battle-log.md) | AR-0181 – AR-0194 | Written |
| E19 | D. Combat | **The derelict** | Defenses, boarding, hacking, survivors, the choice and its consequences | [0057](../lore/decisions/0057-the-arrival-derelict.md), [0058](../lore/decisions/0058-derelict-choice-consequences.md) | AR-0195 – AR-0200 | Written |
| E20 | E. Civilization | **Founding and the home world** | Founding, factors, waves, births, age bands, the Colonial Charter and tithe, the terraforming puzzle | [0014](../lore/decisions/0014-founding-the-home-world.md), [0020](../lore/decisions/0020-early-founding.md), [0065](../lore/decisions/0065-the-home-world.md), [0078](../lore/decisions/0078-puzzle-layers.md) | AR-0201 – AR-0209 | Written |
| E21 | E. Civilization | **Colonies and structures** | Structures and Mark tiers, the colony simulation, holdings, hold strength, governors and policies | [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0069](../lore/decisions/0069-structures-and-colony-building.md), [0070](../lore/decisions/0070-colony-simulation.md) | AR-0210 – AR-0221 | Written |
| E22 | E. Civilization | **Logistics** | Haulers, fold currents and the Route puzzle, supply routes, networks, stock rules, the Translocator | [0068](../lore/decisions/0068-logistics.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) | AR-0222 – AR-0230 | Written |
| E23 | E. Civilization | **Commander and succession** | The Commander, aging and death, Assassination Plots, Heir Designate, the successor bank, Interregnum, Conduct and Reputation, Epithets | [0015](../lore/decisions/0015-succession-of-command.md), [0019](../lore/decisions/0019-commander-death-and-successors.md), [0081](../lore/decisions/0081-commander-style.md), [0084](../lore/decisions/0084-succession-details.md) | AR-0231 – AR-0239 | Written |
| E24 | F. The shared galaxy | **Encounters and diplomacy** | Traces, Detection, first contact, relationships, treaties, war declaration, the PVP grace period | [0005](../lore/decisions/0005-shared-galaxy-pve.md), [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md) | AR-0240 – AR-0248 | Written |
| E25 | F. The shared galaxy | **Chat and safety** | Chat and polling, comms range, Hails, controls, filters, the Moderation Queue and admin area, retention | [0012](../lore/decisions/0012-commander-communication.md), [0087](../lore/decisions/0087-chat-safety.md) | AR-0249 – AR-0258 | Written |
| E26 | F. The shared galaxy | **A.R.I.** | Stance, orders, Stations, the tithe, Censures and the line of defection, Enforcement Battalions | [0026](../lore/decisions/0026-ari-alignment-and-player-freedom.md), [0027](../lore/decisions/0027-ari-presence-and-defection.md), [0080](../lore/decisions/0080-the-line-of-defection.md) | AR-0259 – AR-0267 | Written |
| E27 | F. The shared galaxy | **Enclaves and uplift** | Enclave behavior and reactions, NPC opinions, Local Spacefarers, the Uplift Program | [0030](../lore/decisions/0030-living-npc-factions.md), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [0085](../lore/decisions/0085-uplift.md) | AR-0268 – AR-0276 | Written |
| E28 | F. The shared galaxy | **Trade and currency** | A.R.I. Credits, offers and counters, delivery terms, trade hubs, the Mint | [0039](../lore/decisions/0039-currency-and-trade-value.md), [0077](../lore/decisions/0077-trade.md) | AR-0277 – AR-0285 | Written |
| E29 | F. The shared galaxy | **Missions and contracts** | Missions, Contracts, Galactic Appeals, Requests | [0071](../lore/decisions/0071-missions-and-contracts.md) | AR-0286 – AR-0293 | Written |
| E30 | F. The shared galaxy | **Plunder and raids** | Raids, plunder shares, cooldowns, offline loss caps, NPC attacks | [0072](../lore/decisions/0072-plunder-and-raids.md) | AR-0294 – AR-0300 | Written |
| E31 | F. The shared galaxy | **Distress beacons** | Beacon Range, answers and rescue prices, False Beacons, stranded ships | [0086](../lore/decisions/0086-distress-beacons.md) | AR-0301 – AR-0307 | Written |
| E32 | F. The shared galaxy | **Genetics** | Sequencing, the test-culture puzzle, Genome Designs, crops, gene therapy, hybrids, pathogens, Nutrillium hybrids | [0063](../lore/decisions/0063-genetics.md), [0064](../lore/decisions/0064-nutrillium-hybrids.md), [0078](../lore/decisions/0078-puzzle-layers.md) | AR-0308 – AR-0318 | Written |
| E33 | G. Writing, safety and launch | **AI writing layer** | Anthropic SDK client, batches, caching, Zod-checked output, spending caps, model per text type, the bake-off | [0083](../lore/decisions/0083-ai-model-and-spending.md) | AR-0319 – AR-0326 | Written |
| E34 | G. Writing, safety and launch | **Story content** | Story spine, A.R.I. logs, the Nutrillium story, story beats, the Chronicle, Heir State endings | [0025](../lore/decisions/0025-story-spine-and-milestones.md), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) | AR-0327 – AR-0332 | Written |
| E35 | G. Writing, safety and launch | **Solvability suite** | Worst-case scenarios stacking bad outcomes, including offline, across all systems | [0061](../lore/decisions/0061-no-unwinnable-states.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) | AR-0333 – AR-0337 | Written |
| E36 | G. Writing, safety and launch | **Tuning** | One ticket per numbers question, resolved in playtesting | Open numbers questions | AR-0338 – AR-0362 | Written |
| E37 | G. Writing, safety and launch | **Launch readiness** | Backups, monitoring, spend alerts, the release process, production hardening (legal documents wait for a launch decision, [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md)) | [0031](../lore/decisions/0031-hosting.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md), [0083](../lore/decisions/0083-ai-model-and-spending.md), [0087](../lore/decisions/0087-chat-safety.md) | AR-0363 – AR-0367 | Written |

Settled during their epic: milestone numbers (Q96) in E11, favor numbers (Q57) in E12. Other numbers use provisional values in the tuning module, resolved by E36 tickets.

## Future (no tickets yet)

- **3D battle viewer** (three.js): needs its own decision amending [0001](../lore/decisions/0001-browser-2d-client.md); the Battle Log already supports it ([0089](../lore/decisions/0089-forces-and-battle-log.md)).
- **Monetization:** waits on Q109.
- **Two-factor sign-in:** not at launch (E03 planning).
- **Custom domain** (for example `astral-reach.com`): not bought for now; same-origin routing works without it ([0091](../lore/decisions/0091-no-custom-domain-yet.md)).
- **Phone and tablet support:** desktop and laptop first for now ([0092](../lore/decisions/0092-web-client-conventions.md)).
- **Terms of Service, privacy policy, Code of Conduct:** written when a launch is decided ([0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md)).
- **Push delivery for chat** (WebSockets or a managed service): deferred by [0012](../lore/decisions/0012-commander-communication.md).

## Board

### In progress
*(none)*

### In review
*(none)*

### Blocked
*(none)*

### Backlog
- [AR-0031](AR-0031-google-sign-in.md) — Google sign-in (E03)
- [AR-0032](AR-0032-discord-sign-in.md) — Discord sign-in (E03)
- [AR-0033](AR-0033-linking-sign-in-methods.md) — Linking sign-in methods (E03)
- [AR-0048](AR-0048-web-app-setup.md) — Web app setup (E05)
- [AR-0049](AR-0049-design-tokens-and-base-styles.md) — Design tokens and base styles (E05)
- [AR-0050](AR-0050-base-ui-components.md) — Base UI components (E05)
- [AR-0051](AR-0051-game-display-widgets.md) — Game display widgets (E05)
- [AR-0052](AR-0052-api-client.md) — API client (E05)
- [AR-0053](AR-0053-routing-and-app-frame.md) — Routing and app frame (E05)
- [AR-0054](AR-0054-sign-up-and-sign-in-screens.md) — Sign-up and sign-in screens (E05)
- [AR-0055](AR-0055-account-screens.md) — Account screens (E05)
- [AR-0056](AR-0056-hud-frame.md) — HUD frame (E05)
- [AR-0057](AR-0057-interface-stages-and-panels.md) — Interface stages and panels (E05)
- [AR-0058](AR-0058-keeping-the-view-fresh.md) — Keeping the view fresh (E05)
- [AR-0059](AR-0059-map-foundation.md) — Map foundation (E05)
- [AR-0060](AR-0060-static-site-deploy.md) — Static site deploy (E05)
- [AR-0061](AR-0061-debug-panel-screen.md) — Debug panel screen (E05)
- [AR-0062](AR-0062-playwright-harness.md) — Playwright harness (E05)
- [AR-0063](AR-0063-text-types-and-text-slots.md) — Text types and text slots (E06)
- [AR-0064](AR-0064-template-engine.md) — Template engine (E06)
- [AR-0065](AR-0065-player-text-sanitizing.md) — Player text sanitizing (E06)
- [AR-0066](AR-0066-text-service.md) — Text service (E06)
- [AR-0067](AR-0067-template-writing-guide.md) — Template writing guide (E06)
- [AR-0068](AR-0068-galaxy-shape-and-sectors.md) — Galaxy shape and sectors (E07)
- [AR-0069](AR-0069-star-placement.md) — Star placement (E07)
- [AR-0070](AR-0070-stars.md) — Stars (E07)
- [AR-0071](AR-0071-planetary-systems.md) — Planetary systems (E07)
- [AR-0072](AR-0072-body-physics-and-habitability.md) — Body physics and habitability (E07)
- [AR-0073](AR-0073-regions.md) — Regions (E07)
- [AR-0074](AR-0074-deposits.md) — Deposits (E07)
- [AR-0075](AR-0075-names-and-designations.md) — Names and designations (E07)
- [AR-0076](AR-0076-starting-regions.md) — Starting regions (E07)
- [AR-0077](AR-0077-arrival-system-guarantees.md) — Arrival system guarantees (E07)
- [AR-0078](AR-0078-sites.md) — Sites (E07)
- [AR-0079](AR-0079-generator-version-1.md) — Generator version 1 (E07)
- [AR-0080](AR-0080-generation-solvability-tests.md) — Generation solvability tests (E07)
- [AR-0081](AR-0081-life-trait-model.md) — Life trait model (E08)
- [AR-0082](AR-0082-biospheres.md) — Biospheres (E08)
- [AR-0083](AR-0083-species-from-physics.md) — Species from physics (E08)
- [AR-0084](AR-0084-populations.md) — Populations (E08)
- [AR-0085](AR-0085-civilization-placement.md) — Civilization placement (E08)
- [AR-0086](AR-0086-enclave-identity.md) — Enclave identity (E08)
- [AR-0087](AR-0087-seeded-history.md) — Seeded history (E08)
- [AR-0088](AR-0088-nutrillium-bonded-species.md) — Nutrillium-Bonded Species (E08)
- [AR-0089](AR-0089-native-names-and-life-text.md) — Native names and life text (E08)
- [AR-0090](AR-0090-life-invariants-and-generator-v1.md) — Life invariants and generator v1 (E08)
- [AR-0091](AR-0091-creating-galaxies.md) — Creating galaxies (E09)
- [AR-0092](AR-0092-commander-and-starting-state.md) — The Commander and starting state (E09)
- [AR-0093](AR-0093-begin-expedition.md) — Begin Expedition (E09)
- [AR-0094](AR-0094-closing-enrollment.md) — Closing enrollment (E09)
- [AR-0095](AR-0095-invite-codes.md) — Invite codes (E09)
- [AR-0096](AR-0096-activity-tracking.md) — Activity tracking (E09)
- [AR-0097](AR-0097-neglect-decay-engine.md) — Neglect decay engine (E09)
- [AR-0098](AR-0098-while-you-were-away-report.md) — "While you were away" report (E09)
- [AR-0099](AR-0099-galaxy-screens.md) — Galaxy screens (E09)
- [AR-0100](AR-0100-lifecycle-tests.md) — Lifecycle tests (E09)
- [AR-0101](AR-0101-departments-and-starting-part.md) — Departments and their starting part (E10)
- [AR-0102](AR-0102-task-framework.md) — Task framework (E10)
- [AR-0103](AR-0103-queues-and-cancelling.md) — Queues and cancelling (E10)
- [AR-0104](AR-0104-duration-formula.md) — Duration formula (E10)
- [AR-0105](AR-0105-crew-and-transfers.md) — Crew and transfers (E10)
- [AR-0106](AR-0106-department-heads.md) — Department heads (E10)
- [AR-0107](AR-0107-department-levels.md) — Department levels (E10)
- [AR-0108](AR-0108-departments-panel.md) — Departments panel (E10)
- [AR-0109](AR-0109-department-tests-and-scenario.md) — Department tests and scenario (E10)
- [AR-0110](AR-0110-milestone-definitions.md) — Milestone definitions (E11)
- [AR-0111](AR-0111-civilization-measures.md) — Civilization measures (E11)
- [AR-0112](AR-0112-milestone-engine.md) — Milestone engine (E11)
- [AR-0113](AR-0113-unlock-registry.md) — Unlock registry (E11)
- [AR-0114](AR-0114-milestone-visibility.md) — Milestone visibility (E11)
- [AR-0115](AR-0115-milestone-events-and-text.md) — Milestone events and text (E11)
- [AR-0116](AR-0116-milestone-panel.md) — Milestone panel (E11)
- [AR-0117](AR-0117-milestone-tests-and-scenario.md) — Milestone tests and scenario (E11)
- [AR-0118](AR-0118-favor-core.md) — Favor core (E12)
- [AR-0119](AR-0119-favor-fading.md) — Favor fading (E12)
- [AR-0120](AR-0120-ripples-and-opinions.md) — Ripples and opinions (E12)
- [AR-0121](AR-0121-internal-factions.md) — Internal factions (E12)
- [AR-0122](AR-0122-faction-trouble.md) — Faction trouble (E12)
- [AR-0123](AR-0123-factions-over-time.md) — Factions over time (E12)
- [AR-0124](AR-0124-atrocities.md) — Atrocities (E12)
- [AR-0125](AR-0125-offline-favor-floor.md) — Offline favor floor (E12)
- [AR-0126](AR-0126-collapse-stages.md) — Collapse stages (E12)
- [AR-0127](AR-0127-recovery-actions.md) — Recovery actions (E12)
- [AR-0128](AR-0128-breakaways-and-successor-states.md) — Breakaways and Successor States (E12)
- [AR-0129](AR-0129-retire-command.md) — Retire Command (E12)
- [AR-0130](AR-0130-favor-and-factions-panel.md) — Favor and factions panel (E12)
- [AR-0131](AR-0131-favor-tests-and-scenario.md) — Favor tests and scenario (E12)
- [AR-0132](AR-0132-knowledge-model.md) — Knowledge model (E13)
- [AR-0133](AR-0133-system-sweep.md) — System Sweep (E13)
- [AR-0134](AR-0134-survey-levels.md) — Survey levels (E13)
- [AR-0135](AR-0135-estimates-and-capability.md) — Estimates and survey capability (E13)
- [AR-0136](AR-0136-survey-events.md) — Survey events (E13)
- [AR-0137](AR-0137-artifact-framework.md) — Artifact framework (E13)
- [AR-0138](AR-0138-scan-point-puzzle.md) — Scan point puzzle (E13)
- [AR-0139](AR-0139-core-samples-and-payoff.md) — Core Samples and payoff (E13)
- [AR-0140](AR-0140-survey-charts-and-signature-profiles.md) — Survey Charts and Signature Profiles (E13)
- [AR-0141](AR-0141-naming-bodies.md) — Naming bodies (E13)
- [AR-0142](AR-0142-local-star-chart.md) — Local star chart (E13)
- [AR-0143](AR-0143-system-map-and-body-panel.md) — System map and body panel (E13)
- [AR-0144](AR-0144-scan-map-ui.md) — Scan map UI (E13)
- [AR-0145](AR-0145-survey-tests-and-scenario.md) — Survey tests and scenario (E13)
- [AR-0146](AR-0146-nutrillium-stock-and-containment.md) — Nutrillium stock and containment (E14)
- [AR-0147](AR-0147-consumable-boosts.md) — Consumable boosts from the lower behaviors (E14)
- [AR-0148](AR-0148-in-system-travel.md) — In-system travel (E14)
- [AR-0149](AR-0149-jump-drive-stages.md) — Jump drive stages (E14)
- [AR-0150](AR-0150-jumps.md) — Jumps (E14)
- [AR-0151](AR-0151-stranding-and-residual-ore.md) — Stranding and residual ore (E14)
- [AR-0152](AR-0152-travel-ui.md) — Travel UI (E14)
- [AR-0153](AR-0153-travel-tests-and-scenario.md) — Travel tests and scenario (E14)
- [AR-0154](AR-0154-materials-catalog.md) — Materials catalog, cargo and storage (E15)
- [AR-0155](AR-0155-extraction.md) — Extraction (E15)
- [AR-0156](AR-0156-regrowth.md) — Regrowth (E15)
- [AR-0157](AR-0157-refining-landscape.md) — Refining landscape (E15)
- [AR-0158](AR-0158-test-batches.md) — Test batches (E15)
- [AR-0159](AR-0159-processes-and-production.md) — Processes and production (E15)
- [AR-0160](AR-0160-recipes-and-fabrication.md) — Recipes and fabrication (E15)
- [AR-0161](AR-0161-refinery-and-materials-ui.md) — Refinery and materials UI (E15)
- [AR-0162](AR-0162-materials-tests-and-scenario.md) — Materials tests and scenario (E15)
- [AR-0163](AR-0163-starting-manifest.md) — Starting manifest (E16)
- [AR-0164](AR-0164-food.md) — Food (E16)
- [AR-0165](AR-0165-cryo-and-waking.md) — Cryostasis and waking (E16)
- [AR-0166](AR-0166-hunting.md) — Hunting (E16)
- [AR-0167](AR-0167-injuries.md) — Injuries (E16)
- [AR-0168](AR-0168-disease-and-outbreaks.md) — Disease and outbreaks (E16)
- [AR-0169](AR-0169-treatments-and-resistance.md) — Treatments and resistance (E16)
- [AR-0170](AR-0170-pathogen-puzzle.md) — Pathogen puzzle (E16)
- [AR-0171](AR-0171-survival-ui.md) — Survival UI (E16)
- [AR-0172](AR-0172-survival-tests-and-scenario.md) — Survival tests and scenario (E16)
- [AR-0173](AR-0173-awakening-and-the-call.md) — Awakening and the call from Engineering (E17)
- [AR-0174](AR-0174-diagnosis-and-repair-pool.md) — Diagnosis and the repair pool (E17)
- [AR-0175](AR-0175-core-repairs.md) — Core part repairs (E17)
- [AR-0176](AR-0176-pool-repairs.md) — Coolant Loop and Radiation Shielding (E17)
- [AR-0177](AR-0177-hacking-puzzle-engine.md) — Hacking puzzle engine (E17)
- [AR-0178](AR-0178-drive-control-core-and-first-jump.md) — Drive Control Core and the first jump (E17)
- [AR-0179](AR-0179-opening-arc-ui.md) — Opening arc UI (E17)
- [AR-0180](AR-0180-opening-arc-tests-and-scenarios.md) — Opening arc tests and scenarios (E17)
- [AR-0181](AR-0181-forces-model.md) — Forces model (E18)
- [AR-0182](AR-0182-hulls-modules-and-designs.md) — Hulls, modules and Ship Designs (E18)
- [AR-0183](AR-0183-rift-emp-and-dampers.md) — Rift munitions, EMP Charges and Rift Dampers (E18)
- [AR-0184](AR-0184-ground-units-and-kits.md) — Ground units and Equipment Kits (E18)
- [AR-0185](AR-0185-static-defenses.md) — Static defenses (E18)
- [AR-0186](AR-0186-crew-upkeep-and-readiness.md) — Crew, upkeep, readiness and Captains (E18)
- [AR-0187](AR-0187-battle-engine.md) — Battle engine (E18)
- [AR-0188](AR-0188-battle-events-and-fog.md) — Battle events and fog of war (E18)
- [AR-0189](AR-0189-engagements.md) — Engagements (E18)
- [AR-0190](AR-0190-battle-log.md) — Battle Log (E18)
- [AR-0191](AR-0191-hacking-in-battle.md) — Hacking in battle (E18)
- [AR-0192](AR-0192-battle-log-viewer.md) — Battle Log viewer (2D) (E18)
- [AR-0193](AR-0193-forces-ui.md) — Forces UI (E18)
- [AR-0194](AR-0194-combat-tests-and-scenarios.md) — Combat tests and scenarios (E18)
- [AR-0195](AR-0195-derelict-state-and-defenses.md) — Derelict state and defenses (E19)
- [AR-0196](AR-0196-ways-in.md) — Ways in (E19)
- [AR-0197](AR-0197-boarding-and-salvage.md) — Boarding and salvage (E19)
- [AR-0198](AR-0198-survivors-and-the-choice.md) — Survivors and the choice (E19)
- [AR-0199](AR-0199-derelict-ui.md) — Derelict UI (E19)
- [AR-0200](AR-0200-derelict-tests-and-scenario.md) — Derelict tests and scenario (E19)
- [AR-0201](AR-0201-habitability-tiers.md) — Habitability tiers (E20)
- [AR-0202](AR-0202-founding.md) — Founding (E20)
- [AR-0203](AR-0203-waves-and-population.md) — Waves and population (E20)
- [AR-0204](AR-0204-farming.md) — Farming (E20)
- [AR-0205](AR-0205-colonial-charter-and-tithe.md) — Colonial Charter and the tithe (E20)
- [AR-0206](AR-0206-terraforming-model.md) — Terraforming model (E20)
- [AR-0207](AR-0207-terraforming-plans.md) — Terraforming plans and projections (E20)
- [AR-0208](AR-0208-home-world-ui.md) — Home world UI (E20)
- [AR-0209](AR-0209-founding-tests-and-scenario.md) — Founding tests and scenario (E20)
- [AR-0210](AR-0210-holdings-and-hold-strength.md) — Holdings and hold strength (E21)
- [AR-0211](AR-0211-structures-catalog.md) — Structures catalog (E21)
- [AR-0212](AR-0212-construction.md) — Construction (E21)
- [AR-0213](AR-0213-power-staffing-upkeep-and-damage.md) — Power, staffing, upkeep and damage (E21)
- [AR-0214](AR-0214-build-grid-and-zoning.md) — Build grid and zoning (E21)
- [AR-0215](AR-0215-needs-and-coverage.md) — Needs and coverage (E21)
- [AR-0216](AR-0216-education-and-death-care.md) — Education and death care (E21)
- [AR-0217](AR-0217-layouts.md) — Layouts (E21)
- [AR-0218](AR-0218-governors-and-policies.md) — Governors and policies (E21)
- [AR-0219](AR-0219-colony-view-ui.md) — Colony view UI (E21)
- [AR-0220](AR-0220-holdings-and-sector-map-ui.md) — Holdings list and sector map (E21)
- [AR-0221](AR-0221-colony-tests-and-scenario.md) — Colony tests and scenario (E21)
- [AR-0222](AR-0222-cargo-and-transfers.md) — Cargo and transfers (E22)
- [AR-0223](AR-0223-haulers.md) — Haulers (E22)
- [AR-0224](AR-0224-current-landscape.md) — Current landscape (E22)
- [AR-0225](AR-0225-probes-and-route-puzzle.md) — Probes and the Route puzzle (E22)
- [AR-0226](AR-0226-supply-routes.md) — Supply routes (E22)
- [AR-0227](AR-0227-networks-and-stock-rules.md) — Logistics networks and stock rules (E22)
- [AR-0228](AR-0228-translocator.md) — The Translocator (E22)
- [AR-0229](AR-0229-logistics-ui.md) — Logistics UI (E22)
- [AR-0230](AR-0230-logistics-tests-and-scenario.md) — Logistics tests and scenario (E22)
- [AR-0231](AR-0231-commander-record.md) — The Commander (E23)
- [AR-0232](AR-0232-death-and-plots.md) — Death and assassination plots (E23)
- [AR-0233](AR-0233-successor-bank-and-heir-designate.md) — Successor bank and Heir Designate (E23)
- [AR-0234](AR-0234-succession-flow.md) — Succession (E23)
- [AR-0235](AR-0235-longevity-regimen.md) — Longevity Regimen (E23)
- [AR-0236](AR-0236-conduct-and-reputation.md) — Conduct and Reputation (E23)
- [AR-0237](AR-0237-epithets.md) — Epithets (E23)
- [AR-0238](AR-0238-commander-and-succession-ui.md) — Commander and succession UI (E23)
- [AR-0239](AR-0239-succession-tests-and-scenario.md) — Succession tests and scenario (E23)
- [AR-0240](AR-0240-traces-and-detection.md) — Traces and Detection (E24)
- [AR-0241](AR-0241-first-contact.md) — First contact (E24)
- [AR-0242](AR-0242-relationship-states.md) — Relationship states (E24)
- [AR-0243](AR-0243-treaties.md) — Treaties (E24)
- [AR-0244](AR-0244-war-declaration.md) — War declaration (E24)
- [AR-0245](AR-0245-pvp-grace-and-protections.md) — PVP grace period and protections (E24)
- [AR-0246](AR-0246-npc-diplomacy.md) — NPC diplomacy (E24)
- [AR-0247](AR-0247-diplomacy-ui.md) — Diplomacy UI (E24)
- [AR-0248](AR-0248-encounters-tests-and-scenario.md) — Encounters tests and scenario (E24)
- [AR-0249](AR-0249-comms-range.md) — Comms range (E25)
- [AR-0250](AR-0250-chat-messaging.md) — Chat messaging (E25)
- [AR-0251](AR-0251-hails.md) — Hails (E25)
- [AR-0252](AR-0252-player-controls.md) — Player controls (E25)
- [AR-0253](AR-0253-filters.md) — Word filter and links (E25)
- [AR-0254](AR-0254-reports-and-auto-mute.md) — Reports and auto-mute (E25)
- [AR-0255](AR-0255-moderation-queue.md) — Moderation Queue (E25)
- [AR-0256](AR-0256-retention.md) — Retention (E25)
- [AR-0257](AR-0257-chat-ui.md) — Chat UI (E25)
- [AR-0258](AR-0258-chat-tests.md) — Chat tests (E25)
- [AR-0259](AR-0259-ari-stance-and-pledge.md) — A.R.I. stance and the Pledge (E26)
- [AR-0260](AR-0260-ari-orders-and-contracts.md) — A.R.I. orders and Contracts (E26)
- [AR-0261](AR-0261-ari-stations.md) — A.R.I. Stations (E26)
- [AR-0262](AR-0262-censure-and-warnings.md) — Reprimand, Warning and Censure (E26)
- [AR-0263](AR-0263-defection.md) — Defection (E26)
- [AR-0264](AR-0264-enforcement.md) — Enforcement Pressure and battalions (E26)
- [AR-0265](AR-0265-station-sieges.md) — Station sieges (E26)
- [AR-0266](AR-0266-ari-ui.md) — A.R.I. UI (E26)
- [AR-0267](AR-0267-ari-tests-and-scenario.md) — A.R.I. tests and scenario (E26)
- [AR-0268](AR-0268-enclave-runtime-state.md) — Enclave runtime state (E27)
- [AR-0269](AR-0269-enclave-reactions.md) — Enclave reactions (E27)
- [AR-0270](AR-0270-npc-wars-and-events.md) — NPC wars and events (E27)
- [AR-0271](AR-0271-enclave-trade-preferences.md) — Enclave trade preferences (E27)
- [AR-0272](AR-0272-spacefaring-enclave-behavior.md) — Spacefaring Enclave behavior (E27)
- [AR-0273](AR-0273-uplift-program.md) — Uplift Program (E27)
- [AR-0274](AR-0274-breakaway-and-heir-state-behavior.md) — Breakaway, Successor and Heir State behavior (E27)
- [AR-0275](AR-0275-enclave-ui.md) — Enclave UI (E27)
- [AR-0276](AR-0276-enclave-tests-and-scenario.md) — Enclave tests and scenario (E27)
- [AR-0277](AR-0277-credits-and-reference-value.md) — A.R.I. Credits and reference value (E28)
- [AR-0278](AR-0278-offers-and-counters.md) — Offers and counters (E28)
- [AR-0279](AR-0279-delivery-and-escrow.md) — Delivery and escrow (E28)
- [AR-0280](AR-0280-standing-agreements.md) — Standing agreements (E28)
- [AR-0281](AR-0281-trade-hubs.md) — Trade hubs (E28)
- [AR-0282](AR-0282-dominions-currencies-and-the-mint.md) — Dominions, currencies and the Mint (E28)
- [AR-0283](AR-0283-artifact-trades-and-gifts.md) — Artifact trades and gifts (E28)
- [AR-0284](AR-0284-trade-ui.md) — Trade UI (E28)
- [AR-0285](AR-0285-trade-tests-and-scenario.md) — Trade tests and scenario (E28)
- [AR-0286](AR-0286-missions-board-model.md) — Missions board model (E29)
- [AR-0287](AR-0287-contract-generation.md) — Contract generation (E29)
- [AR-0288](AR-0288-rewards-and-counter-offers.md) — Rewards and counter-offers (E29)
- [AR-0289](AR-0289-contract-outcomes.md) — Contract outcomes (E29)
- [AR-0290](AR-0290-galactic-appeals.md) — Galactic Appeals (E29)
- [AR-0291](AR-0291-requests.md) — Requests (E29)
- [AR-0292](AR-0292-missions-board-ui.md) — Missions board UI (E29)
- [AR-0293](AR-0293-contract-tests.md) — Contract tests (E29)
- [AR-0294](AR-0294-raids.md) — Raids (E30)
- [AR-0295](AR-0295-conquest.md) — Conquest (E30)
- [AR-0296](AR-0296-interception.md) — Interception (E30)
- [AR-0297](AR-0297-raid-protections.md) — Raid protections (E30)
- [AR-0298](AR-0298-npc-attacks.md) — NPC attacks (E30)
- [AR-0299](AR-0299-attack-reports-ui.md) — Attack reports (E30)
- [AR-0300](AR-0300-plunder-tests.md) — Plunder tests (E30)
- [AR-0301](AR-0301-beacon-range-and-broadcast.md) — Beacon range and broadcast (E31)
- [AR-0302](AR-0302-responders-and-prices.md) — Responders and rescue prices (E31)
- [AR-0303](AR-0303-beacon-detection-and-predators.md) — Beacon detection and predators (E31)
- [AR-0304](AR-0304-false-beacons.md) — False Beacons (E31)
- [AR-0305](AR-0305-stranded-ships.md) — Stranded ships (E31)
- [AR-0306](AR-0306-beacon-ui.md) — Beacon UI (E31)
- [AR-0307](AR-0307-beacon-tests.md) — Beacon tests (E31)
- [AR-0308](AR-0308-genetics-unlock-and-samples.md) — Genetics unlock and samples (E32)
- [AR-0309](AR-0309-sequencing.md) — Sequencing (E32)
- [AR-0310](AR-0310-trait-interactions-and-test-cultures.md) — Trait interactions and test cultures (E32)
- [AR-0311](AR-0311-genome-designs-and-growing.md) — Genome Designs and growing (E32)
- [AR-0312](AR-0312-hybrids-control-and-escapes.md) — Hybrids, control and escapes (E32)
- [AR-0313](AR-0313-crops-and-gene-therapy.md) — Engineered crops and gene therapy (E32)
- [AR-0314](AR-0314-terraforming-organisms.md) — Terraforming organisms (E32)
- [AR-0315](AR-0315-engineered-pathogens.md) — Engineered pathogens (E32)
- [AR-0316](AR-0316-nutrillium-hybrids.md) — Nutrillium hybrids (E32)
- [AR-0317](AR-0317-genetics-ui.md) — Genetics UI (E32)
- [AR-0318](AR-0318-genetics-tests.md) — Genetics tests (E32)
- [AR-0319](AR-0319-anthropic-client.md) — Anthropic client (E33)
- [AR-0320](AR-0320-batch-submission.md) — Batch submission (E33)
- [AR-0321](AR-0321-prompt-building.md) — Prompt building (E33)
- [AR-0322](AR-0322-output-validation.md) — Output validation (E33)
- [AR-0323](AR-0323-spending-caps-and-ledger.md) — Spending caps and ledger (E33)
- [AR-0324](AR-0324-text-store-and-upgrades.md) — Text store and upgrades (E33)
- [AR-0325](AR-0325-model-bake-off.md) — Model bake-off (E33)
- [AR-0326](AR-0326-ai-writing-tests.md) — AI writing tests (E33)
- [AR-0327](AR-0327-story-beat-system.md) — Story beat system (E34)
- [AR-0328](AR-0328-ari-logs.md) — A.R.I. logs (E34)
- [AR-0329](AR-0329-nutrillium-lore-hooks.md) — Nutrillium lore hooks (E34)
- [AR-0330](AR-0330-chronicle.md) — Chronicle (E34)
- [AR-0331](AR-0331-galaxy-history.md) — Galaxy history (E34)
- [AR-0332](AR-0332-story-tests.md) — Story tests (E34)
- [AR-0333](AR-0333-worst-case-harness.md) — Worst-case harness (E35)
- [AR-0334](AR-0334-offline-week-worst-case.md) — Offline week worst case (E35)
- [AR-0335](AR-0335-opening-worst-case.md) — Opening worst case (E35)
- [AR-0336](AR-0336-war-and-enforcement-worst-case.md) — War and enforcement worst case (E35)
- [AR-0337](AR-0337-favor-spiral-worst-case.md) — Favor spiral worst case (E35)
- [AR-0338](AR-0338-tune-q89.md) — Tune Q89 (E36)
- [AR-0339](AR-0339-tune-q90.md) — Tune Q90 (E36)
- [AR-0340](AR-0340-tune-q91.md) — Tune Q91 (E36)
- [AR-0341](AR-0341-tune-q94.md) — Tune Q94 (E36)
- [AR-0342](AR-0342-tune-q95.md) — Tune Q95 (E36)
- [AR-0343](AR-0343-tune-q97.md) — Tune Q97 (E36)
- [AR-0344](AR-0344-tune-q99.md) — Tune Q99 (E36)
- [AR-0345](AR-0345-tune-q101.md) — Tune Q101 (E36)
- [AR-0346](AR-0346-tune-q102.md) — Tune Q102 (E36)
- [AR-0347](AR-0347-tune-q103.md) — Tune Q103 (E36)
- [AR-0348](AR-0348-tune-q104.md) — Tune Q104 (E36)
- [AR-0349](AR-0349-tune-q105.md) — Tune Q105 (E36)
- [AR-0350](AR-0350-tune-q106.md) — Tune Q106 (E36)
- [AR-0351](AR-0351-tune-q107.md) — Tune Q107 (E36)
- [AR-0352](AR-0352-tune-q108.md) — Tune Q108 (E36)
- [AR-0353](AR-0353-tune-q110.md) — Tune Q110 (E36)
- [AR-0354](AR-0354-tune-q111.md) — Tune Q111 (E36)
- [AR-0355](AR-0355-tune-q112.md) — Tune Q112 (E36)
- [AR-0356](AR-0356-tune-q113.md) — Tune Q113 (E36)
- [AR-0357](AR-0357-tune-q114.md) — Tune Q114 (E36)
- [AR-0358](AR-0358-tune-q115.md) — Tune Q115 (E36)
- [AR-0359](AR-0359-tune-q116.md) — Tune Q116 (E36)
- [AR-0360](AR-0360-tune-q117.md) — Tune Q117 (E36)
- [AR-0361](AR-0361-tune-q118.md) — Tune Q118 (E36)
- [AR-0362](AR-0362-tune-q119.md) — Tune Q119 (E36)
- [AR-0363](AR-0363-backups-and-restore.md) — Backups and restore (E37)
- [AR-0364](AR-0364-monitoring-and-alerts.md) — Monitoring and alerts (E37)
- [AR-0365](AR-0365-spend-alerts.md) — Spend alerts (E37)
- [AR-0366](AR-0366-release-process.md) — Release process (E37)
- [AR-0367](AR-0367-production-hardening.md) — Production hardening (E37)

### Done
- [AR-0047](done/AR-0047-postman-collection.md) — Postman collection (E04)
- [AR-0045](done/AR-0045-dev-state-tools.md) — Dev state tools (E04)
- [AR-0044](done/AR-0044-sign-in-as-dev-accounts.md) — "Sign in as" for dev accounts (E04)
- [AR-0043](done/AR-0043-loading-scenarios.md) — Loading scenarios (E04)
- [AR-0046](done/AR-0046-scenario-library-check.md) — Scenario library check (E04)
- [AR-0042](done/AR-0042-scenario-format-and-runner.md) — Scenario format and runner (E04)
- [AR-0037](done/AR-0037-account-deletion.md) — Account deletion (E03)
- [AR-0041](done/AR-0041-dev-actions.md) — Dev actions (E04)
- [AR-0040](done/AR-0040-dev-clock.md) — Dev clock (E04)
- [AR-0039](done/AR-0039-dev-tools-guard.md) — Dev tools guard (E04)
- [AR-0038](done/AR-0038-same-origin-routing.md) — Same-origin routing (E03)
- [AR-0036](done/AR-0036-roles-and-admin-guard.md) — Roles and admin guard (E03)
- [AR-0035](done/AR-0035-profile-and-settings.md) — Profile and settings (E03)
- [AR-0034](done/AR-0034-name-filter.md) — Name filter (E03)
- [AR-0030](done/AR-0030-password-reset.md) — Password reset (E03)
- [AR-0029](done/AR-0029-email-sending-and-verification.md) — Email sending and verification (E03)
- [AR-0028](done/AR-0028-email-and-password.md) — Email and password (E03)
- [AR-0027](done/AR-0027-age-gate-and-terms.md) — Age gate and Terms (E03)
- [AR-0026](done/AR-0026-refresh-tokens.md) — Refresh tokens (E03)
- [AR-0025](done/AR-0025-access-tokens.md) — Access tokens (E03)
- [AR-0024](done/AR-0024-player-accounts.md) — Player Accounts (E03)
- [AR-0023](done/AR-0023-api-deploy.md) — API deploy (E02)
- [AR-0022](done/AR-0022-rate-limiting.md) — Rate limiting (E02)
- [AR-0021](done/AR-0021-read-path.md) — Read path (E02)
- [AR-0020](done/AR-0020-command-path.md) — Command path (E02)
- [AR-0018](done/AR-0018-error-format-and-logging.md) — Error format and logging (E02)
- [AR-0017](done/AR-0017-galaxy-store.md) — Galaxy store (E02)
- [AR-0016](done/AR-0016-api-test-harness.md) — API test harness (E02)
- [AR-0015](done/AR-0015-mongodb-layer.md) — MongoDB layer (E02)
- [AR-0014](done/AR-0014-server-clock.md) — Server clock (E02)
- [AR-0013](done/AR-0013-api-skeleton-and-config.md) — API skeleton and config (E02)
- [AR-0019](done/AR-0019-commander-views.md) — Commander views (E02)
- [AR-0012](done/AR-0012-sim-purity-guard.md) — Sim purity guard (E01)
- [AR-0011](done/AR-0011-catch-up-tests.md) — Catch-up tests (E01)
- [AR-0010](done/AR-0010-timer-engine.md) — Timer engine (E01)
- [AR-0009](done/AR-0009-command-framework.md) — Command framework (E01)
- [AR-0008](done/AR-0008-change-overlay.md) — Change overlay (E01)
- [AR-0007](done/AR-0007-galaxy-state-model.md) — Galaxy state model (E01)
- [AR-0006](done/AR-0006-generator-version-pinning.md) — Generator version pinning (E01)
- [AR-0005](done/AR-0005-versioned-documents-and-migrations.md) — Versioned documents and migrations (E01)
- [AR-0004](done/AR-0004-tuning-module.md) — Tuning module (E01)
- [AR-0003](done/AR-0003-game-time.md) — Game time (E01)
- [AR-0002](done/AR-0002-seed-hierarchy.md) — Seed hierarchy (E01)
- [AR-0001](done/AR-0001-seeded-rng.md) — Seeded RNG (E01)

### Cancelled
*(none)*
