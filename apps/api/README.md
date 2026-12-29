# apps/api

The Express API: it holds the true game state and runs every command through `packages/sim`. Stateless by rule: no game state in memory between requests, no background loops ([CLAUDE.md](../../CLAUDE.md) architecture rule 4).

## Running locally

1. Copy `.env.example` (repo root) to `.env` and fill in `MONGODB_URI` with the Atlas development cluster's connection string ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)). Set `APP_ENV=local` and `WEB_ORIGIN=http://localhost:5173`.
2. `npm run api` builds the sim and the API, then starts it on `PORT` (default 3000). Ctrl+C shuts it down cleanly.

Invalid or missing settings stop the process with a list of the bad ones; values are never printed.

## Routes

| Route                                                                                                      | Purpose                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                                                                                              | 200 `{"status":"ok"}` whenever the process is up; never touches the database.                                                                                                                                                                                                                                                             |
| `GET /ready`                                                                                               | 200 if a database ping succeeds, otherwise 503 with `"database":"unreachable"`.                                                                                                                                                                                                                                                           |
| `POST /api/galaxies/:galaxyId/commands`                                                                    | The command path (AR-0020): validate, load, `advanceTo(now)`, apply, save (retrying conflicts), and answer with the acting Commander's view and events. 422 for a rule rejection, 409 when retries run out.                                                                                                                               |
| `GET /api/galaxies/:galaxyId/view`                                                                         | The read path (AR-0021): load, `advanceTo(now)` in memory, and answer with the acting Commander's view (`view.computedAt` is the time it was computed for). Saves only if a timer resolved; on a conflict it skips the save and still answers.                                                                                            |
| `GET /api/galaxies/:galaxyId/texts/:slot`                                                                  | Long text (AR-0066), resolved when a player opens it: `{text: {slot, text, source, firstReadAt}}`. `source` is `ai` for stored AI text, else `template`. The first fetch records the first read; it never moves. 400 for a malformed slot (`<text type>:<subject>`), 404 for a text type no one can open or a subject that doesn't exist. |
| `GET /api/me`                                                                                              | The signed-in player's profile (AR-0035): account ID, display name, email and whether it's verified, sign-in method types, settings, Commanders with their galaxies, `mustAcceptTerms`.                                                                                                                                                   |
| `PATCH /api/me`                                                                                            | `{displayName?, settings?}`: renames through the shared display name rule (3 to 32 characters, visible characters, the blocklist) and validates settings. Renames are limited to 5 a day per account.                                                                                                                                     |
| `PUT /api/me/insignia`                                                                                     | The Insignia (AR-0385, 0120): frame, field, symbol, palette colors and an optional Succession Mark. Checked against the part catalog, the account's earned unlocks, and the account's own galaxies; 400 names each problem's path. Answers the profile. `DELETE` returns to the initials form. 15 saves an hour per account (0121).       |
| `POST /api/me/delete`                                                                                      | `{password}`: deletes the account for good (AR-0037). Personal data goes, sessions end, Commanders stay ownerless in their galaxies; answers `{accountId, status: 'deleted', final: true, ownerlessCommanders}`. 403 `WRONG_PASSWORD` or `NO_PASSWORD`; 5 attempts per 15 minutes per account and IP.                                     |
| `POST /api/admin/accounts/:accountId/close`                                                                | Admins only: `{reason: 'underage' \| 'ban' \| 'other', note?}` closes an account the same way, recording the reason and the admin (AR-0037).                                                                                                                                                                                              |
| `GET /api/admin/ping`                                                                                      | Admins only (AR-0036): `{ok: true, accountId}`; 403 for players and dev callers. Shows the admin guard works until E25 adds the admin area.                                                                                                                                                                                               |
| `GET /api/dev/rate-limit-check`                                                                            | Dev tools only, with an access token or the dev Commander header: 200 `{"ok":true}` behind a deliberately low limit (`tuning.engine.devRateLimitMax`, 3 a minute per IP), so a 429 is easy to see.                                                                                                                                        |
| `POST /api/auth/sign-up`                                                                                   | Email and password (AR-0028, 0109): `{email, password, displayName, dateOfBirth, termsVersion, acceptTerms: true}`. Creates the account through the age gate and answers 202 `{"next":"sign-in"}`, the same whether or not the email was free. Never signs in.                                                                            |
| `POST /api/auth/sign-in`                                                                                   | `{email, password}`: a session response and the refresh cookie. Any failure is 401 `INVALID_CREDENTIALS`, "Wrong email or password."                                                                                                                                                                                                      |
| `POST /api/auth/verify-email`                                                                              | Email verification (AR-0029): `{token}` from the link. 200 `{"emailVerified":true}`; 400 `TOKEN_INVALID` or `TOKEN_EXPIRED`. No sign-in needed.                                                                                                                                                                                           |
| `POST /api/auth/resend-verification`                                                                       | With an access token: a new link (the old one stops working), 202 `{"emailVerified":false}`; 200 `{"emailVerified":true}` with nothing sent if already verified. 3 an hour per account.                                                                                                                                                   |
| `POST /api/auth/request-reset`                                                                             | Password reset (AR-0030): `{email}`. Always 202 `{"next":"check-email"}`; sends a reset link only to an active account with a password. 5 an hour per IP and per email.                                                                                                                                                                   |
| `POST /api/auth/reset-password`                                                                            | `{token, password}`: sets the new password (AR-0028's rules), verifies the email, revokes every session, and answers `{"next":"sign-in"}`. 400 `TOKEN_INVALID` or `TOKEN_EXPIRED`.                                                                                                                                                        |
| `POST /api/auth/refresh`                                                                                   | Sessions (AR-0026): exchanges the `ar_refresh` cookie for a new one and a new access token. Needs `X-Requested-With: astral-reach`. 401 with `details.reason` `MISSING`, `INVALID`, `EXPIRED`, `REUSED` or `ACCOUNT_INACTIVE`.                                                                                                            |
| `POST /api/auth/sign-out`                                                                                  | Revokes the cookie's refresh token and clears the cookie (204). Needs the CSRF header.                                                                                                                                                                                                                                                    |
| `POST /api/auth/sign-out-all`                                                                              | Revokes every refresh token of the account named by the access token; answers `{"revoked":n}`.                                                                                                                                                                                                                                            |
| `GET /api/dev/clock`, `POST /api/dev/clock/skip`, `POST /api/dev/clock/reset`                              | Dev tools only, with a caller: the dev clock (AR-0040). Read it, skip by game or real time, or reset it to zero. See Dev tools.                                                                                                                                                                                                           |
| `POST /api/dev/galaxies/:galaxyId/actions`                                                                 | Dev tools only, with a caller: applies a dev action (AR-0041) and answers like a command, with a `dev` event. See Dev tools.                                                                                                                                                                                                              |
| `GET /api/dev/scenarios`, `POST /api/dev/scenarios/:name/load`                                             | Dev tools only, from this machine: list the repo's scenario files, or load one (AR-0043): its galaxy is rebuilt from the current server time with a dev account per Commander, and the dev clock skips to the scenario's end. See Dev tools.                                                                                              |
| `GET /api/dev/galaxies`, `GET /api/dev/galaxies/:galaxyId/state`, `POST /api/dev/galaxies/:galaxyId/reset` | Dev tools only, with a caller (AR-0045): list the galaxies, read one's raw state (advanced to now, not saved), or reset one from its scenario or its seed. See Dev tools.                                                                                                                                                                 |
| `POST /api/dev/sign-in-as`, `POST /api/dev/token`                                                          | Dev tools only, from this machine, **dev accounts only** (AR-0044, [0113](../../docs/lore/decisions/0113-dev-accounts-and-password-free-sign-in.md)): `{accountId}` starts a full session with the refresh cookie (AR-0026), or issues just an access token (AR-0025). Any other account gets 403 `NOT_A_DEV_ACCOUNT`.                    |
| `GET /api/auth/providers`                                                                                  | Which sign-in providers have a client in settings (AR-0031, AR-0032): `{"google": true, "discord": true}`. The app shows only these buttons.                                                                                                                                                                                              |
| `GET /api/auth/:provider/start`                                                                            | `?return=<path>`: starts provider sign-in (AR-0031): sets the `ar_oauth` flow cookie (state, PKCE verifier, nonce; 10 minutes) and redirects to the provider. See Google and Discord sign-in.                                                                                                                                             |
| `GET /api/auth/:provider/callback`                                                                         | The provider sends the player back here. A known identity gets the refresh cookie and lands on its return path; a new one waits as a pending sign-up and lands on `/sign-up/continue`. Every failure redirects to `/sign-in?error=<reason>`.                                                                                              |
| `GET /api/auth/social/pending`                                                                             | The new identity waiting for the age gate and Terms: `{provider, email, emailVerified, displayName, returnTo}`. 404 `NO_PENDING_SIGN_UP` when there's none or it expired (15 minutes).                                                                                                                                                    |
| `POST /api/auth/social/complete`                                                                           | `{displayName, dateOfBirth, termsVersion, acceptTerms: true}` with the CSRF header: creates the waiting identity's account through the age gate and answers a session response with the refresh cookie. 404 `NO_PENDING_SIGN_UP`, 403 `AGE_GATE`, 409 `EMAIL_IN_USE`.                                                                     |
| `GET /api/auth/terms`                                                                                      | The current Terms version (`TERMS_VERSION`), which sign-up must accept (AR-0027).                                                                                                                                                                                                                                                         |
| `POST /api/auth/terms`                                                                                     | With an access token: the account accepts the current Terms again; answers a session response with `mustAcceptTerms: false`. 409 `TERMS_OUTDATED` for any other version.                                                                                                                                                                  |
| `POST /api/dev/sign-up`                                                                                    | Dev tools only, from this machine: `{displayName, dateOfBirth, termsVersion, acceptTerms: true}` creates a dev account through the age gate and signs it in (201).                                                                                                                                                                        |
| `GET /api/dev/outbox`                                                                                      | Dev tools only, from this machine: the emails the API "sent" (AR-0029), newest first, each with its link's `token`. Filter with `?to=`, `?messageId=` and `?limit=` (default 20).                                                                                                                                                         |

Errors always match `ErrorResponseSchema` in `packages/sim`'s contract: `{"error":{"code","message","details"?,"requestId"}}`, and every response carries the same ID in `X-Request-Id`.

## Layout

- `settings.ts`: environment variables, validated with Zod at startup.
- `app.ts`: `createApp(deps)`, the app factory tests use with stubs; starts nothing.
- `main.ts`: wires the real dependencies, listens, and shuts down on SIGTERM (Render) or SIGINT.
- `server.ts`: `listen` and graceful `shutdown`.
- `clock.ts`: `createServerClock`, the only place the API reads the system clock (AR-0014). Requests get "now" from the `serverNow` dependency. A dev clock offset (E04) applies only in `local` and `test`; lint bans direct clock reads elsewhere (`lint/clock.test.mjs` proves it).
- `database/`: the MongoDB layer (AR-0015).
  - `connection.ts`: `openDatabase`, the process's one client. Each `APP_ENV` uses its own database, `astral-reach-<APP_ENV>` ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)).
  - `collection.ts`: `defineCollection({ name, schema, indexes })` and typed collections. Every read is parsed with the Zod schema (`_id` is stripped unless the schema declares it); every write is validated first. Failures are a `DocumentValidationError` (`INVALID_STORED_DOCUMENT` on read, which is also logged; `INVALID_DOCUMENT` on write, which never reaches the database).
  - A collection of versioned sim documents names its `documentType` (`defineCollection({ …, documentType })`): reads go through the sim's `migrate`, so older formats load as the current one, and every write stores the current format.
  - `collections.ts`: the registry of every collection. At startup the API pings the database and creates each collection's declared indexes (safe to repeat), and exits if the database can't be reached.
- `stores/`: one store per stored document type.
  - `accounts.ts` (AR-0024): Player Accounts, the real person behind one or more Commanders ([0052](../../docs/lore/decisions/0052-authentication-and-accounts.md), [0053](../../docs/lore/decisions/0053-in-house-auth-and-age-limit.md)). `createAccountStore(database.collection(ACCOUNTS))` gives `create`, `findById`, `findByEmail` (any case or spacing), `findByIdentity('google' | 'discord', id)`, `update(account, expectedVersion)` and `addCommander`. The ID is the game's own (`account-<32 hex>`); provider IDs live only under `identities`, at most one password, Google and Discord identity each. Email is optional, stored lowercased, and unique when present; each provider identity is unique; a duplicate is `ALREADY_EXISTS` with the `field`. At most one Commander per galaxy: a schema rule, and `addCommander` answers `COMMANDER_IN_GALAXY`. Updates use the `version` field like galaxy saves (`CONFLICT` means reload and retry). Only the age gate's result is stored, never a date of birth.
  - `rate-limits.ts` (AR-0022): the `rate_limits` counters. One document per limit, scope, subject and fixed window, incremented with an atomic upsert (`incrementOne`); a TTL index on `expiresAt` (the window's end) deletes old windows. Subjects are SHA-256 hashes: no raw IP or account ID is stored.
  - `galaxies.ts` (AR-0017): `createGalaxyStore(database.collection(GALAXIES))` gives `load`, `create` and `save(state, expectedVersion)`. A save writes only if the stored `stateVersion` still equals the version that was loaded, and increments it; otherwise it returns `CONFLICT`, and the caller reloads and retries (AR-0020). Saves never change the generator version. Results are `{ ok, state }` or `{ ok: false, error: { code } }` with `NOT_FOUND`, `ALREADY_EXISTS`, `CONFLICT` or `GENERATOR_VERSION_CHANGED`.
- `http/`: in-house security headers, CORS (only `WEB_ORIGIN`, with credentials; other origins get 403), request context, errors, and serving the built web app (`web-app.ts`, see Same-origin routing).
  - `request-context.ts` (AR-0018): every request gets a UUID, returned in `X-Request-Id`, bound to a child logger, and logged once when it finishes (method, path without the query string, status, duration).
  - `errors.ts` (AR-0018): routes throw `ApiError(code, message, details?)`; `rejectionError` (sim rejections), `storeError` (galaxy store) and `validationError` (Zod) build one. `ERROR_STATUS` is the one table of codes to statuses: `VALIDATION`/`INVALID_JSON`/`UNKNOWN_COMMAND` 400, `UNAUTHENTICATED` 401, `NOT_ALLOWED`/`ORIGIN_NOT_ALLOWED` 403, `NOT_FOUND` 404, `CONFLICT`/`ALREADY_EXISTS` 409, `PAYLOAD_TOO_LARGE` 413 (body limit from `tuning.engine.maxRequestBodyBytes`), `UNSUPPORTED_ENCODING` 415, `RULE_REJECTED` 422 (sim `INVALID_CONTEXT` and `CONFLICT`), `RATE_LIMITED` 429, `INTERNAL` 500. Server errors are logged with their stack and answered with a generic message; only `local` and `test` add `details.internal` (name, message, stack).
- `logging/` (AR-0018): `createLogger({ level })` writes one JSON object per line to stdout (`time`, `level`, `msg`, the request ID and any fields). Everything passes through `redact`: values under secret-looking keys (token, cookie, password, secret, key, authorization, credential, session, uri) and secrets in free text (connection-string credentials, bearer tokens, JWTs, `password=…`, API keys) are replaced with `[REDACTED]`. `LOG_LEVEL` sets the level (default `info`).

## Authentication

- `auth/tokens.ts` (AR-0025): access tokens are JWTs signed with the API's Ed25519 key (`jose`, `EdDSA`). Each names the account (`sub`), its roles and its expiry, `tuning.engine.accessTokenLifetime` (15 minutes), and carries the key's ID (`kid`) in its header. Verification checks the signature against the key the `kid` names, the issuer, audience, expiry (by the server clock, so the dev clock moves it) and claims.
- `auth/authenticate.ts`: runs on every `/api/galaxies` route after the rate limit. It reads `Authorization: Bearer …`, verifies the token and loads the account (one lookup per request); a missing, malformed, tampered, wrong-key or expired token, or a closed, deleted or missing account, gets 401 `UNAUTHENTICATED` with `details.reason` (`EXPIRED`, `INVALID`, `ACCOUNT_INACTIVE`) where there's a token. The acting Commander is the account's Commander in the path's galaxy (403 if it has none). Nothing is kept in memory.
- **Dev header:** in `local` and `test`, `X-Dev-Commander` may stand in for a token (a token wins if both are sent). Staging and production refuse the header with 403, even next to a token.
- **Dev accounts and dev sign-in** (AR-0044, [0113](../../docs/lore/decisions/0113-dev-accounts-and-password-free-sign-in.md)): the only password-free sign-in, local and test only, for **dev accounts** (flagged `dev`; scenario loads, `npm run dev:galaxy` and `POST /api/dev/sign-up` make them). `POST /api/dev/sign-in-as` with `{ "accountId": "account-…" }` starts a full session (below); `POST /api/dev/token` with the same body issues just an access token. Any other account is refused (403 `NOT_A_DEV_ACCOUNT`), and email and password sign-in refuses dev accounts, so they sign in no other way.
- **Keys:** `npm run auth:keygen` prints a new signing key for `ACCESS_TOKEN_SIGNING_KEY` (one per environment: `.env` locally, the Render dashboard deployed). To rotate: make a new key, move the old key's public half (printed with it) into `ACCESS_TOKEN_PREVIOUS_KEYS` as a JSON array, set the new signing key, and drop the old public key after 15 minutes, once every token it signed has expired.

## Sessions

- `stores/refresh-tokens.ts` (AR-0026): a sign-in issues a random 256-bit refresh token. Only its SHA-256 hash is stored, in `refresh_tokens`, with the account, a **family ID** (one per sign-in), the device label (from `User-Agent`), and an expiry, `tuning.engine.refreshTokenLifetime` (30 days, restarting on every rotation). A TTL index on `expiresAt` removes expired records.
- **Rotation:** `POST /api/auth/refresh` atomically marks the presented token used and issues the next one in the same family, plus a new access token. **Reuse detection:** presenting a token that was already used or revoked revokes the whole family (`reuse-detected`, and a `refresh-token-reuse` warning in the log), so a stolen token stops working for both the thief and the player. Two refreshes racing with the same token count as reuse: one wins, then the family ends. The web client must send one refresh at a time (E05).
- **Revocation:** `revoke` (sign-out), `revokeFamily`, and `revokeAccount(accountId, reason)` for sign-out-all, and later password changes, resets, bans and deletion. A refresh for an account that is no longer active revokes all its tokens.
- **The cookie** (`auth/session.ts`, `http/cookies.ts`, written in-house): `ar_refresh`, `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, host-only (never a `Domain`), and `Secure` whenever the request came over HTTPS (`req.secure`, through `TRUST_PROXY_HOPS` on Render) (0091).
- **CSRF:** refresh and sign-out are authenticated by the cookie alone, so they also need `X-Requested-With: astral-reach` (`CSRF_HEADER` in `packages/sim`'s contract), which a cross-site form can't send and CORS only lets the web origin send. Without it: 403 `NOT_ALLOWED`, `details.reason` `CSRF_HEADER_MISSING`. Sign-out-all needs an access token instead.
- `startSession(req, res, account, deps)` is what the sign-in tickets (AR-0028 onward) call: it sets the cookie and returns `SessionResponseSchema` (`accessToken`, `expiresAt`, `accountId`, `mustAcceptTerms`). Nothing about a session is kept in memory.

## Email and password

- `routes/email-password.ts` (AR-0028, [0109](../../docs/lore/decisions/0109-email-sign-up-and-passwords.md)): both routes need the CSRF header. Sign-in sets the refresh cookie, so this also blocks forged sign-ins into an attacker's account.
- **Sign-up reveals nothing.** It answers 202 `{"next":"sign-in"}` whether it created the account (email unverified, and a verification link sent) or the email already had one; in that case nothing changes and the owner is sent a notice (AR-0029). The password is hashed either way, so the timing matches. The web app signs in straight after, with the same email and password.
- **Sign-in reveals nothing either.** An unknown email, a wrong password, an account without a password, and a closed or deleted account all get the same 401 after a full hash (`verifyNothing` when there's nothing to check).
- **Hashing** (`auth/passwords.ts`): Node's `scrypt` (N=2^15, r=8, p=1, 16-byte salt, 32-byte key), stored as `scrypt$N$r$p$salt$hash`. Passwords are normalized (NFKC) and compared with `timingSafeEqual`. Raise `CURRENT_PARAMS` to strengthen it: older hashes still verify, and each is rehashed at its next sign-in.
- **Rules:** 12 to 128 characters (counted as characters, not bytes), no composition rules. Refused, with a message naming the rule, if it's common (`auth/common-passwords.ts`, generated from SecLists' copy of the NCSC top 100,000 passwords, MIT), one repeated character, or contains the email's name or the display name (4 or more characters).
- **Rate limits:** `SIGN_UP_LIMIT` (10 an hour) and `SIGN_IN_LIMIT` (10 per 15 minutes), each counted per IP and per email (the `email` scope reads the body's `email`, normalized and hashed). Only well-formed requests count, so a player fumbling the password rules isn't locked out.
- Passwords and hashes are never logged or returned.

## Google and Discord sign-in

- `routes/social-sign-in.ts`, `auth/oauth.ts` and `auth/google.ts` (AR-0031, [0053](../../docs/lore/decisions/0053-in-house-auth-and-age-limit.md)): OpenID Connect's authorization code flow with PKCE (S256), a `state` value and a nonce, and no provider SDK. The code is exchanged with `fetch`; the ID token is checked with `jose` against Google's published keys (signature, issuer, audience, expiry, nonce).
- **Nothing in memory.** The flow's secrets live in the `ar_oauth` cookie (httpOnly, `SameSite=Lax` so the callback, a navigation from Google, carries it; 10 minutes; used once). A new identity waits in `ar_pending_signup`, a JWT signed with the access-token key under its own audience (15 minutes).
- **New players pass the age gate first.** No account exists until `POST /api/auth/social/complete` passes the age gate and Terms (AR-0027). Google's email is recorded, verified if Google says so.
- **No merge by email.** A new Google identity whose email another account already has goes back to sign-in with `error=email-in-use`; that player signs in and links Google there (AR-0033).
- **Errors** come back as `/sign-in?error=` `cancelled`, `failed`, `email-in-use`, `email-unverified`, `account-unavailable` or `not-configured` (`SocialSignInErrorSchema`), never as a JSON page. The code, tokens and secret are never logged.
- **Rate limits:** the callback counts toward `SIGN_IN_LIMIT` and finishing toward `SIGN_UP_LIMIT`, per IP.
- **Discord** (`auth/discord.ts`, AR-0032): OAuth 2.0 with PKCE and `state` (no nonce: Discord gives no ID token). The code is exchanged with `fetch`, then the player is read from `GET /users/@me`, asking only for the scopes `identify` and `email`. The email must be one Discord has verified, or the player goes back with `error=email-unverified`. The Discord user ID is stored under `identities.discord`, and the name offered is the global display name, else the username. No merge by email, as with Google.
- **Setting up Google** in the [Google Cloud console](https://console.cloud.google.com/apis/credentials):
  1. OAuth consent screen: External, the app's name and a support email, scopes `openid`, `email` and `profile`. While it's in Testing, only the listed test users can sign in.
  2. Credentials → Create OAuth client ID → Web application, with one authorized redirect URI per address the app runs at, each `WEB_ORIGIN` + `/api/auth/google/callback`:
     - `http://localhost:5173/api/auth/google/callback` (local: the web dev server forwards `/api` to the API);
     - `https://astral-reach-api.onrender.com/api/auth/google/callback` (Render).
  3. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: `.env` locally, the Render dashboard deployed. Both or neither; without them the button doesn't show.
- **Setting up Discord** in the [Discord developer portal](https://discord.com/developers/applications):
  1. The application → OAuth2 → Redirects: add `http://localhost:5173/api/auth/discord/callback` and `https://astral-reach-api.onrender.com/api/auth/discord/callback`.
  2. Copy the Client ID, and reset the Client Secret to see it. Put them in `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`: `.env` locally, the Render dashboard deployed. Both or neither; without them the button doesn't show.

## Email

- `email/mailer.ts` (AR-0029, [0110](../../docs/lore/decisions/0110-email-provider-deferred.md)): routes send through a `Mailer`. In `local` and `test` it's the **dev outbox**: each message is stored in `dev_outbox` (kept 7 days) and logged as `dev-outbox` with `GET /api/dev/outbox?messageId=…`, never the link itself, since tokens stay out of logs. Real mail is never sent. In `staging` and `production` no provider is configured yet: nothing is sent, and an `email-not-sent` warning names the kind of email, never the address. [AR-0367](../../docs/tickets/AR-0367-production-hardening.md) adds a provider, with its key only in Render's environment settings.
- `email/templates.ts`: plain-text templates for verification, password reset, and "someone tried to sign up with your email" (0109). Links point at the web app (`WEB_ORIGIN`), which reads `?token=` and calls the API (E05).
- `stores/email-tokens.ts`: random 256-bit tokens, stored as SHA-256 hashes in `email_tokens` with their purpose (`verify-email`, `password-reset`), account, the address sent to, and an expiry. A TTL index deletes them. Using one claims it atomically (single use). Issuing a new one retires the account's earlier unused ones.
- **Verification:** sign-up sends a link (`tuning.engine.emailVerificationTokenLifetime`, 24 hours). `POST /api/auth/verify-email` marks the email verified if the link was sent to the address the account still has. A sign-up with a taken email sends its owner a notice instead.
- **Password reset** (`routes/password-reset.ts`, AR-0030): the link lasts `tuning.engine.passwordResetTokenLifetime` (1 hour). The new password is checked before the link is spent, so a refused password leaves it usable. A reset marks the email verified, since opening the link proves the player reads it. It also revokes every refresh token (`password-reset`), so all sessions end. Accounts that sign in only with Google or Discord get no reset email; they add a password by linking (AR-0033).

## Dev tools

- **`DEV_TOOLS`** (AR-0039, [0051](../../docs/lore/decisions/0051-dev-workflow-and-testing.md)): on by default in `local` and `test`, off in `staging` and `production`. With `DEV_TOOLS=on` in staging or production the API refuses to start (`Invalid API settings`), so the setting being off isn't the only guard. When they're on, startup logs a warning.
- **`DATABASE_NAME`** (AR-0062): with `APP_ENV=test` only, a throwaway database in place of `astral-reach-test`. It must start with `astral-reach-test-`, the prefix the test cleanup is allowed to drop. The browser tests ([web-e2e](../web-e2e/README.md)) start the API on a fresh one per run. Any other `APP_ENV` refuses to start with it set.
- **`AI_TEXT`** (AR-0066, [0083](../../docs/lore/decisions/0083-ai-model-and-spending.md) 65f): whether the AI writer hook runs. Off by default in `local` and `test`, where every text is its template; on by default in `staging` and `production`. Until E33 the hook does nothing either way.
- **Dev routes live under `/api/dev`** and are mounted only when dev tools are on; otherwise those paths are 404 like any unknown route. The dev commands and the dev Commander header follow the same setting.
- **The dev clock** (AR-0040): one offset, stored in `dev_clock` for the whole local or test database, is added to server time. A middleware reads it once per request and carries it through that request with `AsyncLocalStorage` (`requestClockOffset` in `clock.ts`), so the clock hook stays synchronous and nothing is kept between requests. `GET /api/dev/clock` shows real time, the offset, server time and (with `?galaxyId=`) that galaxy's game date; `POST /api/dev/clock/skip` takes `{ "game": { "years", "months", "days", "hours", "minutes" } }` (through the game speed constant) or `{ "real": { "days", "hours", "minutes", "seconds" } }`, up to 10 real years at a time, and only grows the offset; `POST /api/dev/clock/reset` sets it to zero. Galaxies already advanced past real time after a reset simply wait until it catches up. Tests move time with the harness clock instead, so they can run in parallel.
- **Dev actions** (AR-0041): `POST /api/dev/galaxies/:galaxyId/actions` applies a dev action (`DEV_ACTIONS` in `packages/sim`, registered as `rules.devActions` only with dev tools on) through `writeGalaxy` (`game/galaxy-write.ts`), the same load, advance, apply and save loop as the command path, and answers like a command: the caller's view and events, starting with a `dev` event naming the action. The command path never knows dev actions (400 `UNKNOWN_COMMAND`). The built-in `add-dev-note` adds a note to any Commander; later epics add real ones.
- **Scenarios** (AR-0043, [scenarios/](../../scenarios/README.md)): `GET /api/dev/scenarios` lists the files in the repo's `scenarios/` folder (`dev/scenario-library.ts`, read from disk on every request; names are checked before they become paths), each with its description or the reason it isn't valid. `POST /api/dev/scenarios/:name/load` runs it (`runScenario` in `packages/sim`) from the current server time with the API's own rules, then:
  - saves the galaxy with `galaxies.overwrite` (dev tools only), replacing any galaxy with the same ID (it comes from the seed) one past its `stateVersion`, so loading again replaces rather than piles up;
  - makes or resets a **dev account** for each Commander (`dev/dev-accounts.ts`): flagged `dev`, no password or provider, named `Dev <label>`, linked to that Commander, with an ID from the galaxy and Commander so reloads reuse it (roles are kept);
  - records where the galaxy came from in `dev_scenarios` (dev tools only);
  - skips the dev clock by the scenario's total skipped time, so server time is the scenario's end and the galaxy is playable at once.

  A scenario that fails answers 422 `RULE_REJECTED` naming the step (`details`: `scenarioError`, `step`); an invalid file 400; an unknown name 404. The answer lists each Commander's label, ID and dev account.

- **State tools** (AR-0045): `GET /api/dev/galaxies` lists every galaxy (`galaxies.list`, dev tools only) with its ID, seed (hex), generator version, Commander count and the scenario it came from (`dev_scenarios`), or null. `GET /api/dev/galaxies/:galaxyId/state` is the raw `GalaxyState`, unfiltered (every Commander's changes), advanced to now and never saved; it can be large. `POST /api/dev/galaxies/:galaxyId/reset` reloads the galaxy from its scenario placed so that it **ends now** (`dev/install-scenario.ts`, shared with loading; the dev accounts are reset too), or, with no scenario, recreates it empty from the same seed and generator version, keeping its Commanders. Resetting never moves the dev clock (use the clock reset for that). A scenario whose file is gone is 404; one whose seed changed is 409 (load it instead).
- **Who may call them** ([0111](../../docs/lore/decisions/0111-dev-sign-in-routes-loopback-only.md)): the routes that hand out sessions (`token`, `sign-in-as`, `sign-up`, `outbox`) and the scenario routes (which make password-free accounts) answer only requests from this machine (`http/loopback.ts`, the socket address, never `X-Forwarded-For`). Every other dev route needs an access token or the dev Commander header.

## Same-origin routing

Without a custom domain (decision 0091), the browser reaches the API through the web app's own address, so the refresh cookie stays first-party (AR-0038).

- **Every route the browser calls lives under `/api`**: `/api/auth/*`, `/api/me`, `/api/galaxies/*`, `/api/admin/*`. `/health` and `/ready` stay at the root: Render's health checker calls the API service directly, never through the web app.
- **The refresh cookie** is host-only (no `Domain`), `Path=/api/auth`, `SameSite=Strict`, `HttpOnly`, and `Secure` whenever the request arrived over HTTPS.
- **Locally**, the Vite dev server (E05, AR-0048) forwards `/api` to the API, and `WEB_ORIGIN` is the Vite address (`http://localhost:5173`):

  ```ts
  // apps/web/vite.config.ts (E05)
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:3000' } }
  ```

  Vite's proxy keeps the `Origin` header, so the API's origin and CSRF checks still apply.

- **On Render**, the API service also serves the built web app (AR-0376, [0117](../../docs/lore/decisions/0117-api-serves-the-web-app.md)), so the game has one address, `https://astral-reach-api.onrender.com`, and `WEB_ORIGIN` is that address. A static site with an `/api/*` rewrite (AR-0060) carried the session but added three proxy hops, which would have given every player the same IP.
  - `http/web-app.ts` is mounted last, before the 404, only when `WEB_APP_DIR` is set (`apps/web/dist` on Render). `/api/*`, `/health` and `/ready` always reach the API.
  - Real files are served as they are. Files under `/assets/` (content-hashed by Vite) get `Cache-Control: public, max-age=31536000, immutable`; every other page gets `no-cache`. Any other `GET` or `HEAD` gets `index.html` for client-side routing; a missing file under `/assets/` is a JSON 404.
  - Pages carry the API's security headers with their own content security policy (`WEB_APP_CONTENT_SECURITY_POLICY`): the app's own scripts, styles, images and API calls, and no framing.
  - To try it locally: `npx nx run-many -t build -p api web`, then start the API with `WEB_APP_DIR=apps/web/dist` and `WEB_ORIGIN` set to the API's own address (for example `http://localhost:3011` with `PORT=3011`).

- `same-origin.db.test.ts` puts a forwarding proxy in front of the API as the web app's origin and runs sign-up, sign-in, refresh and `/api/me` through it.

## Ending an account

- `accounts/close-account.ts` (AR-0037, [0112](../../docs/lore/decisions/0112-system-actions-and-ownerless-commanders.md)), shared by `POST /api/me/delete` and `POST /api/admin/accounts/:accountId/close`:
  1. Each Commander is marked ownerless in its galaxy: the `mark-commander-ownerless` system action through `writeGalaxy`, like any change. A missing galaxy or Commander is logged and skipped.
  2. The account keeps only its ID record: display name, email, identities, settings and extra roles are cleared; the status becomes `deleted` (the player) or `closed` (an admin), and `closure` records the reason, time and admin. The email and identities are free for a new account.
  3. Every refresh token is revoked (`account-deleted` or `account-closed`); access tokens stop at the next request because the account isn't active. Unused email links are retired. The closure is logged as `account-closed`.
- Commanders go first and marking is idempotent, so a failed request can run again. A second closure is refused (403 `ALREADY_CLOSED`).
- Deleting needs the password again (403 `WRONG_PASSWORD`, not 401, so the client doesn't take it for an expired session). Accounts without a password get 403 `NO_PASSWORD` until Google and Discord re-authentication (AR-0031, AR-0032). Admins can't close their own account this way (`OWN_ACCOUNT`).

## Admin role

- **Roles** (AR-0036): every account is a `player`; `admin` is added on top. The access token carries the roles, but `requireAdmin` (`admin/guard.ts`, after `authenticate`) checks the account loaded for the request, so removing the role takes effect on the next request. Dev callers are never admins. Others get 403 `NOT_ALLOWED`.
- **Granting:** there's no endpoint. `npm run admin:role -- grant <accountId>` (or `remove`) changes the account straight in the database that `MONGODB_URI` and `APP_ENV` name, in any environment, production included.
- **Logged:** every request the guard lets through is logged as `admin-action` with the admin's account ID, method and path. The script logs `admin-role`.
- Admin tools exist in production (unlike dev tools), so they're built as carefully as player endpoints.

## Profile

- `routes/profile.ts` (AR-0035, AR-0385): `GET /api/me`, `PATCH /api/me` and `PUT`/`DELETE /api/me/insignia`, with an access token. The stored Insignia is optional on the account and read through `normalizeInsignia`. The profile never includes sign-in secrets or provider IDs, only which methods are linked.
- **Display names** follow one rule, `displayNameProblem` in `packages/sim`'s contract. Names are normalized (NFKC, trimmed, single spaces), 3 to 32 characters (`tuning.engine.displayNameMinLength`/`MaxLength`), visible characters only, and pass the blocklist (AR-0034). Sign-up (`DisplayNameSchema` in `SignUpRequestSchema`) and `POST /api/dev/sign-up` use the same rule. The web app can check before sending.
- **Settings** validate against `AccountSettingsSchema`, empty until later epics add fields (the Comms Setting, E25). Unknown fields are refused.
- **Rename limit:** `DISPLAY_NAME_CHANGE_LIMIT`, 5 a day per account. Only a real change counts; settings updates and "renaming" to the current name don't.

## Age gate and Terms

- `auth/age-gate.ts` (AR-0027, 0053): `passAgeGate(req, res, fields, deps)` runs before any account is created, for every sign-in method. The fields (`AgeGateSchema` in `packages/sim`'s contract) are `dateOfBirth` (`YYYY-MM-DD`), `termsVersion` and `acceptTerms: true`. It returns only what the account keeps: `ageCheck: {result: 'adult', checkedAt}` and `terms: {version, acceptedAt}`. The date of birth is never stored, and log keys containing `birth` are redacted.
- **The age** is computed from `serverNow()`. A birthday counts once it has begun anywhere (UTC+14). The minimum age (18, canon) lives only in this module: no request, response or message names it.
- **Refused:** 403 `NOT_ALLOWED`, `details.reason` `AGE_GATE`, with a neutral message. The browser gets the `ar_age_refused` cookie (httpOnly, `Path=/`, 400 days, `SameSite=Lax` so the Google and Discord callbacks carry it). Any later sign-up from that browser gets the same refusal, whatever date it sends. It's a light check, not identity verification.
- **Other answers:** a malformed, impossible or future date gets 400 `VALIDATION` and no marker. A Terms version other than `TERMS_VERSION` gets 409 `CONFLICT`, `TERMS_OUTDATED`.
- **Terms re-acceptance:** every session response carries `mustAcceptTerms`, true when the account last accepted an older version. Raising `TERMS_VERSION` asks everyone again at their next sign-in or refresh, and `POST /api/auth/terms` records the new acceptance.

## Rate limiting

- `http/rate-limit.ts` (AR-0022): `defineRateLimit({ name, windowMs, max, by })` and the `rateLimit(limit, deps)` middleware. `by` lists the scopes counted: `ip`, `account`, and `email` (the request body's `email`, normalized; AR-0028). Each subject has its own counter, and any of them can refuse. Over the limit: 429 `RATE_LIMITED` with `Retry-After` (whole seconds until the window ends) and `details.limit`, and a `rate-limited` warning in the log (limit and scope, never the IP or email).
- `http/limits.ts` holds the named limits; their numbers live in the tuning registry. `DEFAULT_LIMIT` (300 a minute per IP, `tuning.engine.defaultRateLimit*`) covers everything under `/api/galaxies`, so the command and read paths. `/api/auth` has it too, and sign-up and sign-in add their own (AR-0028, by IP and by email). Chat (E25) will add another; the account scope counts once E03 supplies the account.
- **Client IP behind Render:** `req.ip` reads `X-Forwarded-For` only through `TRUST_PROXY_HOPS` trusted proxies (Express `trust proxy`). The default is 1 in staging and production and 0 elsewhere (the socket address; the header is ignored). Render's proxies add 3 entries, so `render.yaml` sets 3 ([0114](../../docs/lore/decisions/0114-trust-proxy-hops-on-render.md)). Entries before the trusted hops are client-supplied and never used, so a client can't pick its own IP.

## Commands, views and dev tools

- `routes/commands.ts` runs the command path. Saves use the galaxy's state version; on a conflict the whole path reruns from a fresh load, up to `tuning.engine.commandAttempts` (5), then 409. A rule rejection is 422 and saves nothing (timers resolved during that attempt are simply resolved again next time). Each command logs its type, galaxy, Commander, outcome, attempts and duration, never the state.
- `routes/views.ts` runs the read path. A read that resolved no timer writes nothing. One that did tries to save with the loaded version; on a conflict it skips the save and answers with its own result, which is safe because resolution is deterministic (AR-0011): the other writer saved the same results. Each read logs the galaxy, Commander, due timers, save outcome (`none`, `saved` or `skipped`) and duration.
- `routes/galaxy-request.ts` holds what both routes share: the galaxy ID check, the acting Commander and the membership check.
- **Text** (AR-0066, [0093](../../docs/lore/decisions/0093-template-text-storage.md)): `text/text-service.ts` resolves every text: the stored AI text if there is one, otherwise the template rendered with the galaxy's pinned template version and the subject's seed. Views and command answers carry their short text inline in `view.texts` (keyed by slot ID, the sim's `inlineTexts` rule), resolved in one query per request; long text comes from `routes/texts.ts`, with facts built by `text/long-texts.ts`. Resolving records first reads in the `texts` collection (at most two batched writes a request); template text itself is never stored. The AI writer hook (`text/ai-writer.ts`) is offered every text that isn't AI-written yet; a hook that throws is logged and the template stands.
- `game/rules.ts` hands the API the game rules, composed in `packages/sim` (`gameRules`, AR-0042, so the scenario runner uses the same ones): commands, timer kinds, view parts and event visibility rules. The sim's dev system (`dev-note`, `dev-schedule` and the `devNotes` view part) is registered only in `local` and `test`.
- **Acting Commander:** from the access token's account (AR-0025, see Authentication), or the `X-Dev-Commander` header in `local` and `test` only.
- `npm run dev:galaxy [-- name]` creates (or finds) a galaxy in the local database with Commanders `commander-a` and `commander-b` and prints its ID. Its dev accounts are flagged `dev` and reset on every run. Refused outside `local` and `test`; scenarios (AR-0043) do this and more.

## Deploying (Render and Atlas)

The API runs as a Render web service defined by [`render.yaml`](../../render.yaml) at the repo root ([0031](../../docs/lore/decisions/0031-hosting.md), [0108](../../docs/lore/decisions/0108-first-api-deploy.md)). It deploys from `main` only after every GitHub check on the commit passes. `npm run check:render` (also run in CI's lint job) keeps the blueprint valid and keeps secrets out of it.

**Free tier before launch.** The free service sleeps after 15 minutes without traffic, and the next request waits about a minute while it wakes. That's accepted until launch; E37 moves to a paid instance. Free services get 750 instance hours a month and may be restarted by Render at any time, which is harmless because the API keeps no state in memory.

### Environment variables

Every variable is set on Render, never in the repo. Values marked _dashboard_ are prompted for when the blueprint is first applied (`sync: false`); the others are in `render.yaml`.

| Variable                                     | Value on Render                                                                                                                                                | Set in                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `APP_ENV`                                    | `production` (database `astral-reach-production`; dev tools off)                                                                                               | `render.yaml`              |
| `PORT`                                       | `10000`, Render's default                                                                                                                                      | `render.yaml`              |
| `LOG_LEVEL`                                  | `info`                                                                                                                                                         | `render.yaml`              |
| `TRUST_PROXY_HOPS`                           | `3`: Render's proxies add three `X-Forwarded-For` entries (measured, below)                                                                                    | `render.yaml`              |
| `NX_DAEMON`                                  | `false`: no Nx background daemon during the build                                                                                                              | `render.yaml`              |
| `MONGODB_URI`                                | The `astral-reach-api` user's SRV connection string (below)                                                                                                    | dashboard (secret)         |
| `WEB_APP_DIR`                                | `apps/web/dist`: the built web app this service serves (AR-0376)                                                                                               | `render.yaml`              |
| `WEB_ORIGIN`                                 | The web app's address, which is this service's own: `https://astral-reach-api.onrender.com` ([0117](../../docs/lore/decisions/0117-api-serves-the-web-app.md)) | `render.yaml`              |
| `ACCESS_TOKEN_SIGNING_KEY`                   | The Ed25519 key that signs access tokens, one line of JWK JSON from `npm run auth:keygen`. Its own key, never the local one                                    | dashboard (secret)         |
| `ACCESS_TOKEN_PREVIOUS_KEYS`                 | Optional, only during a key rotation (below)                                                                                                                   | dashboard                  |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Discord sign-in's OAuth2 client (AR-0032); see Google and Discord sign-in. Optional: without them the button doesn't show                                      | dashboard (secret)         |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`   | Google sign-in's OAuth client (AR-0031); see Google and Discord sign-in. Optional: without them the button doesn't show                                        | dashboard (secret)         |
| `TERMS_VERSION`                              | Optional; defaults to `1`. Raise it when the Terms change (E37)                                                                                                | `render.yaml` or dashboard |

Node comes from `.nvmrc` (26). Locally, the same names live in the git-ignored `.env` (see `.env.example`).

### Atlas setup

The project `astral-reach` and its free M0 cluster already exist ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)). To recreate them, or to set up the deploy for the first time:

1. **Cluster:** in Atlas, create the project `astral-reach`, then **Create → M0 (Free)**. Pick the region matching the Render region in `render.yaml`: the cluster is in Virginia (AWS `us-east-1`) and the service in Render's `virginia`.
2. **Database user for the API:** **Database Access → Add New Database User**. Name `astral-reach-api`, password authentication with **Autogenerate Secure Password** (copy it once). Under **Database User Privileges → Specific Privileges**, add `readWrite` on database `astral-reach-production` only. Don't reuse the development user.
3. **Network access:** create the Render service first (below) so its **Connect → Outbound** tab shows the region's outbound IP ranges. Add each range under **Network Access → Add IP Address**. Not `0.0.0.0/0`.
4. **Connection string:** **Connect → Drivers** gives `mongodb+srv://astral-reach-api:<password>@<cluster-host>/?retryWrites=true&w=majority`. Put in the password; this is `MONGODB_URI`. The database name isn't needed in the string: the API picks `astral-reach-production` from `APP_ENV`.

### Render setup

1. In Render, **New → Blueprint**, connect the GitHub repo, and pick `main`. Render reads `render.yaml` and proposes `astral-reach-api`, which runs the API and serves the web app. (An existing Blueprint picks up changes when `render.yaml` changes on `main`; if it doesn't, use **Manual Sync** on the Blueprint.) The `astral-reach-web` static site from AR-0060 is no longer in the blueprint: Render doesn't delete it, so delete it under its **Settings → Delete Static Site**.
2. When prompted, enter `MONGODB_URI` and `ACCESS_TOKEN_SIGNING_KEY`, then **Apply**. The first deploy fails until Atlas allows Render's outbound ranges (Atlas setup step 3); add them, then **Manual Deploy → Deploy latest commit**.
3. Check the service's URL (`https://astral-reach-api.onrender.com` or similar): `/health` and `/ready` return 200. `/ready` proves Atlas is reachable.
4. **Check `TRUST_PROXY_HOPS`.** Open `/health` in a browser, then search the service's **Logs** for `forwardedEntries`: only public requests have it (Render's own health checks don't). It counts the `X-Forwarded-For` entries the API received, never the addresses. It was `3` on 2026-12-24, from a desktop connection and from mobile data ([0114](../../docs/lore/decisions/0114-trust-proxy-hops-on-render.md)). Check from mobile data too, since a VPN or work proxy adds an entry of its own. If Render's count changes, set `TRUST_PROXY_HOPS` to it in `render.yaml`: too low and every player shares one rate-limit key, too high and a client can pick its own IP.

5. **Check the web app** (AR-0060, AR-0376) at `https://astral-reach-api.onrender.com`, the same address as the API:
   - Sign up or sign in, reload the page and stay signed in.
   - Open a deep link such as `/account` directly: the app loads.
   - `curl -I` the page and a file under `/assets/`: the page answers `Cache-Control: no-cache` and the asset `public, max-age=31536000, immutable`.
   - Search the **Logs** for `forwardedEntries` on a request from the app: it should match `TRUST_PROXY_HOPS` (3) like a direct request (step 4).
   - The browser console shows no content security policy errors.

A `sync: false` variable added to `render.yaml` after the service exists isn't prompted for: add it by hand under the service's **Environment** before merging, or the deploy stops at startup with `… is required` (Render keeps serving the last good deploy).

After that, every merge to `main` that touches the API or the web app (see the `buildFilter` in `render.yaml`) deploys the service once CI passes.

## Postman

The collection and its local and Render environments live in [`tools/postman/`](../../tools/postman/README.md). Each API ticket adds its requests there; `npm run check:postman` (run in CI) fails if a route has none.

## Tests

Run them with `npx nx run api:test` (or `npm test` for every project).

- **Unit tests** (`*.test.ts`) run the app on a random port with a stubbed database, or test one module alone.
- **Database tests** (`*.db.test.ts`) use a real MongoDB and are required: without a connection string they fail and say how to set one.
  - **Locally:** the Atlas development cluster, through `MONGODB_URI` in the repo's `.env` ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)). Set `MONGODB_TEST_URI` to use another server instead.
  - **In CI:** a `mongo:8.0` service container started for the `test` job, with `MONGODB_TEST_URI=mongodb://localhost:27017`. It's a standalone server, not a replica set, so tests that need transactions must say so (none do yet; galaxy saves use version checks, AR-0017).
- **Isolation:** each test file (or `startTestApi()` call) gets its own `astral-reach-test-<random>` database, dropped when it closes. Nothing drops a database without that prefix. If a run is killed midway, leftover `astral-reach-test-*` databases are safe to delete in Atlas.
- **TTL indexes:** MongoDB deletes expired documents by real time, and the default test clock (2026-01-01) is already past. A test whose documents expire through a TTL index (rate-limit counters, refresh tokens) starts at `TTL_SAFE_CLOCK_START` (2100-01-01), or MongoDB can delete them partway through. CI's MongoDB runs the TTL job more often, so this shows up there first.

### Writing an API test

The harness is in `src/testing/` ([harness.ts](src/testing/harness.ts)); [routes/health.db.test.ts](src/routes/health.db.test.ts) is the sample to copy.

```ts
import { useTestApi } from '../testing/harness.js';

const api = useTestApi(); // one server and one test database for this file

it('reads health', async () => {
  const body = await api().get('/health', HealthResponseSchema); // checks status 200 and the schema
});

it('moves time', async () => {
  api().clock.advance(6 * 60 * 60 * 1000); // what the app sees as "now" moves forward 6 hours
});
```

- `get(path, schema, { status, headers })` and `post(path, body, schema, …)` check the status (200 by default) and parse the body with its Zod schema. `request(path, init)` returns the raw `Response`.
- `clock` is a test clock wired through the server clock's hooks (AR-0014). It starts at a fixed time (`TEST_CLOCK_START`) and moves only forward, with `advance(ms)` and `set(at)`.
- `database` is the file's test database, for arranging data or inspecting what a request stored. `logged` collects what the app logged.
