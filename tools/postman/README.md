# Postman

The Astral Reach API collection and its environments ([AR-0047](../../docs/tickets/done/AR-0047-postman-collection.md)). The files here are the source of truth: each API ticket adds its requests to the collection (Definition of Done), and `npm run check:postman` (run in CI) checks that the files parse, hold no secrets, and have a request for every route the API registers.

| File                                   | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astral-reach.postman_collection.json` | Every route, grouped by area (Start here, Health, Auth, Galaxy, Dev tools), each with tests that check the response.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `local.postman_environment.json`       | `baseUrl` (`http://localhost:3000`), `webOrigin`, `galaxyId` (the `npm run dev:galaxy` galaxy), `commanderId`, `accountId` (commander-a's dev account), `accessToken` (set by the Auth and Session requests), `refreshToken` and `firstRefreshToken` (set by the Session requests), `termsVersion` (set by the Age gate requests), `signUpEmail` and `signUpPassword` (set by the Email and password requests), `verifyEmail` and `verifyToken` (set by the Email verification requests), `resetEmail`, `resetToken` and `resetRefreshToken` (set by the Password reset requests), `scenarioGalaxyId` and `scenarioAccountId` (set by the Scenarios requests), and `twoGalaxyId`, `accountA` and `accountB` (set by the Sign in as requests) `accessTokenExpiresAt` (set by every sign-in), and `signInEmail` and `signInPassword` (empty: set them as current values in Postman) for a local API. |
| `render.postman_environment.json`      | The same keys for the API on Render (`https://astral-reach-api.onrender.com`). Dev routes don't exist there: sign in with email and password.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

No secrets go in these files: tokens are set by the requests' scripts at run time, and secret values (`accessToken`, `refreshToken`, `signInPassword`, …) stay empty in the repo. Put your own values in Postman's **Current value** column, which isn't exported.

## Using it

1. In Postman: **Import** → choose the collection and both environments.
2. Pick an environment (top right): **Astral Reach: local** or **Astral Reach: Render**.
3. Locally, start the API: `npm run api` at the repo root. Run `npm run dev:galaxy` once, too: the Galaxy folder and several Auth requests use its galaxy and dev account (`galaxyId`, `accountId`).
4. Send requests one by one, or run a folder: its **⋯** menu → **Run folder**. Each request's **Test Results** tab shows what passed. Folders marked "run in order" depend on the request before.

**After a ticket adds routes:** import the collection file again and choose **Replace** when Postman asks, so your copy matches the repo. Changes you make in Postman don't flow back; to keep one, export the collection over this file and include it in the ticket's PR.

## Signing in

**Start here → Sign in** gets a session for the requests that send `Authorization: Bearer {{accessToken}}`:

- **Sign in as (local dev)**: the `{{accountId}}` dev account, without a password (local and test only, dev accounts only, [0113](../../docs/lore/decisions/0113-dev-accounts-and-password-free-sign-in.md)).
- **Sign in (email and password)**: anywhere, including Render, with `signInEmail` and `signInPassword` set as current values.
- **Refresh the access token**: the access token lasts 15 minutes; this gets a new one with the saved refresh token (and rotates it).

Each saves `accessToken`, `accessTokenExpiresAt` and `refreshToken`. The cookie jar is off for these, so the refresh token is sent by hand.

## The common flow

**Start here → Common flow**, run in order (local): load the `fresh-start` scenario → sign in as its Commander → read the view → start a 6 game hour timer → skip 6 game hours on the dev clock → read the view again (the timer resolved). It's the browser walk, in Postman.

## Areas

- **Collection-level tests** (AR-0018) run on every request: each response has an `X-Request-Id`, and every error body matches the contract (`code`, `message`, `requestId` equal to the header).

### Health

- **Health** (AR-0013): `/health`, `/ready`, and the behaviour every route shares: CORS, security headers and JSON errors.

### Auth

- **Access tokens** (AR-0025): **Dev token** gets a 15-minute access token for the dev account (`POST /api/dev/token`, local and test only) and saves it as `{{accessToken}}`; the view requests then show a token working (200), missing (401) and tampered (401). Run `npm run dev:galaxy` once after updating so the dev accounts exist.
- **Session** (AR-0026): run in order. **Sign in (dev)** starts a session for the dev account (`POST /api/dev/sign-in-as`, local and test only, dev accounts only); **Refresh** and **Refresh again** rotate the refresh token; **Reuse the first token** replays the used first token and gets 401 `REUSED`, and **Session ended** shows the newest token died with its family. Then the CSRF refusal (403), sign-out, and sign-out-all. These requests turn off Postman's cookie jar and send `Cookie: ar_refresh={{refreshToken}}` by hand, so the walk can replay an old token.
- **Age gate** (AR-0027): run in order. It reads the Terms version, then signs up through `POST /api/dev/sign-up` (local and test only): adult (201), invalid date (400), outdated Terms (409), under age (403, which sets the `ar_age_refused` cookie), then adult again from the same cookie jar (403). Last, the dev account accepts the current Terms again. To rerun the folder, delete the `ar_age_refused` cookie for localhost in Postman's Cookies dialog.
- **Email and password** (AR-0028): run in order. Sign up with a new email (202), sign up again with the same email (the same 202), and a common password (400). Then sign in (200), sign out (204), sign in again, a wrong password and an unknown email (the same 401). Sign-up turns off the cookie jar so a leftover age marker can't refuse it.
- **Email verification** (AR-0029): run in order. Sign up with a new email, read the dev outbox (`GET /api/dev/outbox`, local and test only), verify with the token (200), verify again (400, single use), then resend while verified (200, nothing sent).
- **Password reset** (AR-0030): run in order. Sign up and sign in with the old password, request a reset (202), read the link from the outbox, try a common password (400, the link survives), reset (200). Then the old session's refresh fails (401), the old password fails (401), the new one signs in (200), and the link can't be reused (400).
- **Profile** (AR-0035): as the dev account (each request gets a fresh token). Read the profile, rename it (stored trimmed), try a blocked name (400; the sample is stored encoded and decoded by a pre-request script), a too-short name (400) and an unknown setting (400), then rename back.
- **Account deletion** (AR-0037): run in order. Sign up with a fresh email, sign in, try deleting with a wrong password (403), delete the account (200, final), see the token refused (401) and sign-in refused (401), then sign up again with the same email (202).
- **Admin** (AR-0036): ping as the dev account (403), run `npm run admin:role -- grant <accountId>`, ping again (200, and `admin-action` in the API log), then `npm run admin:role -- remove <accountId>`. **Close an account (admin)** (AR-0037), while admin, closes `{{accountB}}` (run Dev tools → Sign in as first; loading `two-commanders` again reopens it).

### Galaxy

- **Commands** (AR-0020): `POST /api/galaxies/:galaxyId/commands` with the dev commands. Run `npm run dev:galaxy` first: it creates the local galaxy whose ID is the environment's `galaxyId` (the ID comes from the seed, so it's always the same), with Commanders `commander-a` (the environment's `commanderId`) and `commander-b`.
- **Views** (AR-0021): `GET /api/galaxies/:galaxyId/view`, the read path, on the same dev galaxy. **View after a timer** schedules a 1 game hour timer and waits about 10 seconds before it sends, so it takes a moment.

### Dev tools

- **Rate limit** (AR-0022): **Rate limited (429)** uses up the low dev limit on `GET /api/dev/rate-limit-check` (3 a minute per IP; it sends the dev Commander header, since dev routes need a caller) and checks the 429, its `Retry-After` header and the error body. The general limit on `/api/galaxies` routes is 300 a minute, which normal use never reaches.
- **Dev clock** (AR-0040): run in order on the dev galaxy. Read the clock (with the galaxy's game date), start a 6 game hour dev timer, see it pending, skip 6 game hours, see it resolve on the next read, try a backward skip (400), then reset the clock.
- **Dev actions** (AR-0041): run the built-in `add-dev-note` dev action on the dev galaxy (200, the note in the view and a `dev` event), grant a dev unlock (AR-0057: `home-system` stage and the `dev-panel` key, both in the view's `interface` part), then send the first body to the command path (400 `UNKNOWN_COMMAND`).
- **Scenarios** (AR-0043): list the scenario files (`fresh-start` is valid), load `fresh-start` (saves `scenarioGalaxyId` and `scenarioAccountId`, Commander `a`'s dev account), load it again (`replaced: true`, same galaxy and account), and an unknown name (404). Each load also skips the dev clock by the scenario's skipped time (none for `fresh-start`).
- **Sign in as** (AR-0044): load the `two-commanders` scenario (saves `twoGalaxyId`, `accountA` and `accountB`), sign in as `a` and read the view (only `a`'s note), sign in as `b` and read the view (only `b`'s note), then the old `POST /api/dev/sign-in` path (404). The dev sign-in routes take **dev accounts only** ([0113](../../docs/lore/decisions/0113-dev-accounts-and-password-free-sign-in.md)): run `npm run dev:galaxy` once after updating so the `{{accountId}}` dev account is flagged.
- **Dev state** (AR-0045): after the Scenarios folder. List galaxies (the fresh-start galaxy shows its scenario), add a note with a dev action, read the raw state (the note is in its changes), reset the galaxy (reloaded from fresh-start, ending now; the clock doesn't move), and read the raw state again (no changes).
