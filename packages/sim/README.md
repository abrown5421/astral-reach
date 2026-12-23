# @astral-reach/sim

Game rules, procedural generation, timer resolution, command handling and Zod schemas.

- **Pure:** imports only Zod and its own code. No React, Express, MongoDB, browser or Node APIs, and no reading the clock; the current time is always an argument ([CLAUDE.md](../../CLAUDE.md) architecture rule 1).
- **Deterministic:** randomness comes only from the in-house seeded RNG.
- Module boundaries ([0075](../../docs/lore/decisions/0075-nx-monorepo.md)): nothing here imports from `apps/*`.
- Lint enforces purity: `Math.random`, `Date` and `performance` are errors in this package.

## Modules

- `rng/`: the seeded RNG (sfc32, 128-bit seeds) behind `createRng(seed)`. Its test fixtures come from an independent implementation; changing the algorithm is a generator version change (AR-0006).
- `seed/`: the seed hierarchy (galaxy → sector → system → body, plus named streams such as `battle` or `timer`). Child seeds are a cyrb128 hash of the parent seed, a domain and an id; the rules are documented in `seed.ts` and pinned by fixtures from an independent implementation.
- `time/`: game time (0013) and the game calendar (0104). `time/constants.ts` is the only place the time-scale ratio and calendar numbers appear; lint rejects those literals anywhere else in the sim.
- `tuning/`: the tuning registry (0090 T2). Every number the rules use lives here with its unit, a description and its numbers question (or the decision that settled it); values are Zod-validated at load and frozen. Rules read `tuning.<area>.<name>.value`, never literals.
- `storage/`: versioned stored documents (0051, architecture rule 9). Every document has `schemaVersion` and `generatorVersion`; each type registers one schema per version and a pure migration per step, and `migrate(type, doc)` validates, migrates and validates again, returning a typed error instead of throwing. Shipped types go in `src/documents.ts`, where a test checks their chains.
- `generators/`: generator version pinning (0051). Each version bundles the RNG, seed rules and (from E07) generation; galaxies keep the version they were created with. Any change to generated output for a seed needs a new version: each version's fixture in `generators/fixtures/` must never change.
- `galaxy/`: the root galaxy state (`GalaxyState`): seed, pinned generator version, times, the state version for optimistic concurrency, the sequence counter behind deterministic IDs (`nextId`), Commanders, stored changes and pending timers. Never generated content.
- `changes/`: the change overlay (0004). Stored changes are indexed by entity path (`sector:s-0/system:sys-1/body:b-1`) in `GalaxyState.changes`; `viewEntity` applies an entity's changes to its generated base in sequence order without mutating it. Systems register their own change kinds with `defineChangeKinds`.
- `commands/`: the command framework (architecture rule 2). `defineCommand(type, shape, handler)` and `defineCommandRegistry` build a Zod discriminated union; `applyCommand(registry, state, raw, { now, commanderId })` validates, gives the handler its own RNG stream, and returns the new state and events or a typed rejection. Handlers are pure; the input state is frozen while they run.
- `timers/`: the lazy timer engine (0002, architecture rule 7). `scheduleTimer` converts a game-time duration to real ms once; `advanceTo(state, now, kinds)` resolves every ended timer in end-time order (ties by creation), each at its own end time with its own RNG stream, including chains, up to a tuning safety limit. Idempotent and monotonic. Systems register timer kinds with `defineTimerKinds`.
- `testing/` (test-only, not built): the catch-up harness. `runCatchUp(script, stepping)` plays commands and timers to a target time the way the API does; `compareCatchUp` checks that one big advance and many small steps give the same state and events. Later epics reuse it with their own command and timer kinds; see `testing/catch-up.test.ts`. Keep frequently recurring processes closed-form or coarse so an 8-week catch-up stays under the timer safety limit.

## Purity rules (AR-0012)

The sim must give the same result for the same inputs on any machine, in any order, at any time (architecture rules 1 and 5). Lint enforces it in every file under `packages/sim`:

- **No clock:** `Date`, `Date.now`, `new Date()`, `performance.now`. The time is always an argument; the API passes it in, including any dev clock offset, so the sim never knows it is being offset.
- **No outside randomness:** `Math.random`, `crypto`. Use the seeded `Rng`.
- **No real timers:** `setTimeout`, `setInterval`, `setImmediate`, `queueMicrotask` and their clear functions. Use the lazy timer engine.
- **No host APIs:** `globalThis`, `window`, `document`, `navigator`, `location`, `localStorage`, `sessionStorage`, `fetch`, `XMLHttpRequest`, `WebSocket`, `process`, `Buffer`, `require`, `module`, `__dirname`, `__filename`.
- **Imports:** `zod` and relative paths only (tests may also import `vitest`).

`lint/purity.fixture.ts` breaks each rule on purpose and `lint/purity.test.mjs` checks that every banned line is reported. A justified exception (such as a test timing itself) needs an inline `eslint-disable-next-line` with a reason.

- `dev/` (AR-0020): a tiny, clearly fake system for exercising the command path before real commands exist: `dev-note` (adds a private note; a duplicate is a `CONFLICT` rejection), `dev-schedule` (a timer that adds a note when it fires) and the `devNotes` view part. The API registers it only in `local` and `test`. Not game design.
- `contract/`: Zod schemas shared by the API and the web client: the view envelope and its base parts, the view response (`ViewResponseSchema`, AR-0021), Player Account parts (`AccountIdSchema`, roles, statuses, settings, and `AccountCommandersSchema`: one Commander per galaxy; AR-0024), the session response (`SessionResponseSchema`) and the CSRF header (`CSRF_HEADER`, `X-Requested-With: astral-reach`; AR-0026), the age gate and Terms (`AgeGateSchema`, `DateOfBirthSchema`, `TermsVersionSchema`, `TermsResponseSchema`, `AcceptTermsSchema`; AR-0027), email and password (`SignUpRequestSchema`, `SignUpResponseSchema`, `SignInRequestSchema`, `EmailAddressSchema`, `PasswordSchema`; AR-0028), email verification (`VerifyEmailRequestSchema`, `EmailVerificationResponseSchema`; AR-0029), password reset (`RequestResetSchema`, `RequestResetResponseSchema`, `ResetPasswordSchema`; AR-0030), the command response (`CommandResponseSchema`, the `X-Dev-Commander` header) and the error response (`ErrorResponseSchema`: `code`, `message`, optional `details`, `requestId`; the `X-Request-Id` header, AR-0018).
- `views/`: Commander views (AR-0019, shared-galaxy rule 2). `viewFor(state, commanderId, now, registry)` builds a view only from registered parts (strict: anything else is excluded); `eventsFor` passes a Commander their own events plus those a registered visibility rule lets them perceive.
