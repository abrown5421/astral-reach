# CLAUDE.md — Astral Reach

Astral Reach is a persistent, procedurally generated galactic civilization simulator, played in the browser. The player is the Commander of an expedition vessel who guides an emerging human civilization outward from a single system to the galaxy. It's PVE-first in shared galaxies (at most 25 Commanders each), where meeting another Commander is rare. Full vision: [docs/lore/00-vision.md](docs/lore/00-vision.md).

## Source of truth

- **[docs/lore/](docs/lore/README.md) (the canon) is the single source of truth** for game mechanics, world rules, lore, and decisions. Read the relevant canon docs before working on any feature.
- **Canon first, code second.** If a task changes how the game works, update (or propose an update to) canon _before_ or _with_ the code change. Never implement mechanics that contradict canon. If canon is silent or ambiguous, ask; don't invent.
- **Use glossary terms exactly** ([docs/lore/glossary.md](docs/lore/glossary.md)) in code identifiers, docs, and UI text. New concepts get a glossary entry first.
- **Significant decisions** (design or technical) get a record in [docs/lore/decisions/](docs/lore/decisions/README.md).
- Do not edit docs marked `Status: Canon` or accepted decisions without the user's approval. Changes go in a new decision record.

## Tech stack

TypeScript end to end ([0006](docs/lore/decisions/0006-tech-stack.md)). An **Nx monorepo** on npm workspaces ([0075](docs/lore/decisions/0075-nx-monorepo.md)): local cache only (no Nx Cloud); lint enforces module boundaries (`sim` imports nothing from the workspace; apps may import `sim`, never each other); CI runs `nx affected`.

| Workspace      | Purpose                                                                                                     | Tech                                                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `packages/sim` | Game rules, procedural generation, timer resolution, command handling, Zod schemas. Pure and deterministic. | TypeScript, Zod                                                                                                        |
| `apps/web`     | Browser client: maps, HUD, modules.                                                                         | React, Vite, Redux Toolkit, RTK Query; SVG or Canvas 2D for maps                                                       |
| `apps/api`     | Holds the true game state; writes AI text.                                                                  | Node.js, Express, MongoDB (official driver), Anthropic SDK ([0083](docs/lore/decisions/0083-ai-model-and-spending.md)) |

- Testing: Vitest; Playwright for browser tests ([0051](docs/lore/decisions/0051-dev-workflow-and-testing.md)). Lint and format: ESLint + Prettier. Node: the current LTS version, pinned in the repo.
- Auth: in-house, no provider (Google, Discord, email + password). The API issues and verifies its own short-lived JWTs on every request; refresh tokens are rotated, stored hashed in MongoDB, and sent as httpOnly cookies. Players must be 18+ ([0052](docs/lore/decisions/0052-authentication-and-accounts.md), [0053](docs/lore/decisions/0053-in-house-auth-and-age-limit.md)).
- Hosting: API as a Render web service (paid, no cold starts) that also serves the built web app at the same address, database on MongoDB Atlas ([0031](docs/lore/decisions/0031-hosting.md), [0117](docs/lore/decisions/0117-api-serves-the-web-app.md)).
- No game or rendering engine ([0001](docs/lore/decisions/0001-browser-2d-client.md)). No Mongoose (Zod is the schema layer). No third-party RNG.
- Adding a new runtime dependency or framework needs the user's approval.

Commands (Node 26 LTS, pinned in `.nvmrc`):

- `npm install`: install dependencies and enable the git hooks (`.githooks/`).
- `npx nx affected -t lint typecheck test build`: what CI runs; use before reporting a ticket.
- `npm run lint` / `typecheck` / `test` / `build`: the same targets across every project.
- `npx nx run sim:test` (or `api`, `web`): one project's target.
- `npm run e2e`: the Playwright browser tests (`apps/web-e2e`); they start their own API and web app on a fresh test database.
- `npm run api`: start the API locally with settings from `.env` (see `.env.example`).
- `npm run web`: start the web app at <http://localhost:5173>; it forwards `/api` to the local API.
- `npm run dev:galaxy`: create the local dev galaxy and its dev accounts for Postman walks (local and test only). `npm run auth:keygen`: print a new access-token signing key. `npm run admin:role -- grant|remove <accountId>`: grant or remove the admin role.
- `npm run format`: Prettier. `npm run check:tickets`: validate `docs/tickets`. `npm run check:render`: validate the Render blueprint (`render.yaml`). `npm run check:postman`: validate the Postman collection (JSON, no secrets, a request for every route). `npm run ticket:done -- AR-NNNN --pr <number>`: complete a ticket (Done, moved to `docs/tickets/done/`).

## Architecture rules

These rules keep the game correct in shared galaxies and keep hosting costs near zero. They aren't optional.

1. **`packages/sim` is pure.** It imports only Zod and its own code: no React, Express, MongoDB, browser or Node APIs, and no reading the clock. The current time is always passed in as an argument.
2. **State changes only through commands.** Commands (`StartSurvey`, `PlotCourse`, …) are Zod-validated objects. The UI sends them; the sim validates and applies them. Nothing else changes game state.
3. **One request path:** web (RTK Query mutation) → api (Zod-validate) → load galaxy state → `advanceTo(serverNow)` → apply command → save → respond. There's no browser-only mode that runs the sim on the client.
4. **The API is stateless.** No game state kept in memory between requests, no background loops or scheduled jobs, no sticky sessions.
5. **Generation is deterministic.** Use only the in-house seeded RNG, never `Math.random()`. Seeds are derived hierarchically: galaxy → sector → system → body ([0004](docs/lore/decisions/0004-seeded-generation.md)).
6. **Store changes, not generated content.** The database holds player-caused changes and state that can't be generated (this includes AI text, rule 12).
7. **Timers resolve lazily**, in order of end time, using **server time** ([0002](docs/lore/decisions/0002-time-model.md)).
8. **Zod schemas are the single type definition.** Derive types with `z.infer`; validate at every boundary (HTTP input, database reads).
9. **Everything stored is versioned.** Saved documents record their schema version and generator version. Format changes ship with a migration. Each galaxy keeps generating with the generator version it was created with; generator changes apply to new galaxies unless a deliberate migration says otherwise ([0051](docs/lore/decisions/0051-dev-workflow-and-testing.md)).
10. **Game time vs. real time:** game rules express durations in game time. 1 real day = 1 game year, converted through a single constant in `packages/sim`; nothing else hard-codes the ratio ([0013](docs/lore/decisions/0013-time-scale.md)).
11. **Galaxy writes are concurrency-safe.** Two requests may advance the same galaxy at once; writes use optimistic concurrency (a galaxy version number, retry on conflict) or MongoDB transactions ([0031](docs/lore/decisions/0031-hosting.md)).
12. **The seed decides, AI writes** ([0035](docs/lore/decisions/0035-ai-characterization.md), [0083](docs/lore/decisions/0083-ai-model-and-spending.md)). Characterization (names, histories, descriptions, bios, event text) is built from seeded facts and written by template or by AI. AI calls live only in `apps/api`, never in `packages/sim`. AI never decides a rule or a number, and nothing reads AI text to make a decision. Every AI text has a template fallback and a spending cap; it's written lazily, stored once per galaxy with its source, model and prompt version, and shared by all Commanders. Player text is sanitized before it goes into a prompt.

## Shared-galaxy design rules

Every mechanic must hold up under these rules ([0005](docs/lore/decisions/0005-shared-galaxy-pve.md)). Flag any design that breaks them.

1. One clock for everyone: no pausing, no save reloading, no speeding up time.
2. Changes are public: anything a Commander changes in the galaxy is visible to others.
3. Gameplay interactions are asynchronous, measured in minutes to hours. Chat between Commanders may be live, but it never changes game state ([0012](docs/lore/decisions/0012-commander-communication.md)).
4. The rules resolve conflict, never live player control.
5. Protections against established players preying on new ones are part of the rules.
6. No pay-to-win: nothing for sale gives an advantage over other Commanders ([0008](docs/lore/decisions/0008-monetization-principles.md)).
7. One encounter system for everyone: Enclaves, A.R.I., and Commanders (their civilizations and factions) use the same encounter, diplomacy, favor, and combat rules ([mechanics/encounters.md](docs/lore/mechanics/encounters.md)). Never build a separate PVP feature.
8. Outside forces never end a player's game: the home world can't be lost to war or neglect, and holdings are harder to lose the closer they are to it ([0011](docs/lore/decisions/0011-home-world-and-hold-strength.md)). **The one exception:** losing all favor with your own people ends the game ([0029](docs/lore/decisions/0029-favor-system.md)).
9. No dead-end starts, no permanent stranding: the arrival system guarantees what's needed to repair the jump drive and restock NT-8, and the starting region guarantees a habitable home world candidate. Every system contains residual Nutrillium ore, so reckless players can get stranded but always have a costly way back ([0014](docs/lore/decisions/0014-founding-the-home-world.md), [0017](docs/lore/decisions/0017-travel-and-jump-drive.md), [0022](docs/lore/decisions/0022-stranding-recovery.md)).
10. No single right path: major choices (A.R.I. stance, how a Commander rules, what they pursue) carry real risks and rewards either way. Flag any design that makes one path strictly better ([0026](docs/lore/decisions/0026-ari-alignment-and-player-freedom.md)).
11. No unwinnable states: challenging, never unwinnable. No mechanic, alone or combined with others, may leave a player with no way forward. Every pressure needs a way out; recovery resources have floors; new mechanics are checked against existing ones for stacking worst cases, including while offline; puzzles and skill never gate survival. The only intended loss is the collapse of your own people's favor, which must be warned and reversible until the end ([0061](docs/lore/decisions/0061-no-unwinnable-states.md)). Flag any design that could trap a player.
12. Hands-on play: the Commander does, not waits. Every major system has an A.R.I. standard baseline that always works, plus a seeded guess-and-check discovery puzzle that finds better ways. Each solved puzzle becomes a saved, tradeable artifact (a Process, a Route, …) reused across holdings; the exception is terraforming, where every world is its own puzzle ([0078](docs/lore/decisions/0078-puzzle-layers.md)). Each system gets its own kind of puzzle; puzzles are asynchronous with no reflexes, server-checked, and never required to survive. Timers come back with readouts that shape the next move ([0067](docs/lore/decisions/0067-hands-on-play.md)). Flag any mechanic that is only waiting.

## Testing rules

- Generators have seed regression tests: a known seed must produce known output.
- Timer and catch-up logic is tested across large time gaps (hours, days, weeks).
- Solvability tests guard rule 11: generator invariants (e.g. enough ore for every guarantee) and worst-case scenarios that stack bad outcomes must still leave a way forward.
- Game rules are tested in `packages/sim` directly, without the API or UI. Most tests live there.
- API tests run against a test database. Playwright covers a small set of key browser flows, usually starting from a scenario.

## Dev tools

Dev tools exist for local and test builds only, behind an environment flag; the API refuses them in production ([0051](docs/lore/decisions/0051-dev-workflow-and-testing.md)).

- **Dev clock:** a time offset added to server time (e.g. "skip 6 hours"). Production always uses real time.
- **Scenarios:** save states scripted as seed + commands + time skips, stored as JSON in the repo. Building a feature includes writing a scenario that reaches it.
- **Debug panel:** view state, skip time, grant materials, reveal the map, reset the galaxy.
- **Browser walk:** load a scenario → do the new thing → skip time → check the result.

## Development process

Version control and ticketing follow [docs/procedures/](docs/procedures/README.md) ([0076](docs/lore/decisions/0076-version-control-and-ticketing.md)). Read it before any git work. The essentials:

- **One ticket, one branch, one PR, one squash commit on main.** Tickets are `AR-NNNN` files in [docs/tickets/](docs/tickets/README.md). The only PRs without a ticket are `ticketing` PRs that add tickets.
- **Types:** `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `build`, `ci`, `perf`, `ticketing`.
- **Names** (100 characters or fewer, lowercase kebab case):
  - branch: `<type>-ar-NNNN-<slug>`;
  - commit subject: `<type>: <kebab-description>` (the only allowed non-kebab characters are `: ` after the type; the body is free text and keeps the `Co-Authored-By` trailer);
  - PR title: `<type>: ar-NNNN-<slug>`;
  - stacked PRs add `part-N` after the ticket number.
- **The epic track** ([0115](docs/lore/decisions/0115-epic-track.md), [development-loop](docs/procedures/development-loop.md)): the developer assigns an epic and Claude finishes it without waiting. Per ticket, in build order: branch from an updated main → set In progress → implement with tests → `nx affected` → walk it yourself (Postman requests against the local API, browser steps headless or with Playwright) → set Done, push, open the PR with the template, assign the developer → squash merge once every check is green → pull main. No stacks. Batch design calls where canon is silent, new runtime dependencies and anything needing the developer's accounts; keep going on unblocked work. Report what landed at the end of the epic.
- **Full loop:** on request, for a ticket or epic: report how to test, the developer walks and approves, the developer squash merges. Claude never merges PRs that change process rules.
- **Never** push, open a PR or merge outside the epic track or the full loop; never push or force-push main after the initial commit; never use `--no-verify`; update branches by rebasing, not merging.
- **Stacked PRs** ([pull-requests](docs/procedures/pull-requests.md#stacked-prs)): part 1 targets main, each part targets the one before; approve each on its own diff, then collapse top-down.
- **Phases:** finish the lore → write all tickets and scaffold Nx with hooks and CI → `chore: initial-commit` straight to main → the loop. Until the initial commit, don't `git init`.

## Working with this repo

- Keep this file concise. It holds rules and pointers; detail lives in `docs/`.
- `docs/lore/` is the canon, `docs/tickets/` holds tickets, `docs/procedures/` holds development rules. Status labels (`Status: Canon`) and the word "canon" refer to `docs/lore/`.
