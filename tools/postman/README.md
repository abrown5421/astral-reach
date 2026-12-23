# Postman

The Astral Reach API collection and its environments. The files here are the source of truth: each API ticket adds its requests to the collection (Definition of Done), and [AR-0047](../../docs/tickets/AR-0047-postman-collection.md) completes it with sign-in scripts and a Render environment.

| File                                   | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astral-reach.postman_collection.json` | Every route, grouped by area, each with tests that check the response.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `local.postman_environment.json`       | `baseUrl` (`http://localhost:3000`), `webOrigin`, `galaxyId` (the `npm run dev:galaxy` galaxy), `commanderId`, `accountId` (commander-a's dev account), `accessToken` (set by the Auth and Session requests), `refreshToken` and `firstRefreshToken` (set by the Session requests), `termsVersion` (set by the Age gate requests), `signUpEmail` and `signUpPassword` (set by the Email and password requests), and `verifyEmail` and `verifyToken` (set by the Email verification requests) for a local API. |

No secrets go in these files. Tokens will be set by scripts at run time (AR-0047).

## Using it

1. In Postman: **Import** → choose both files.
2. Pick the **Astral Reach: local** environment (top right).
3. Start the API: `npm run api` at the repo root.
4. Send requests one by one, or run the whole collection: the collection's **⋯** menu → **Run collection**. Each request's **Test Results** tab shows what passed.

**After a ticket adds routes:** import the collection file again and choose **Replace** when Postman asks, so your copy matches the repo. Changes you make in Postman don't flow back; to keep one, export the collection over this file and include it in the ticket's PR.

## Areas

- **Health** (AR-0013): `/health`, `/ready`, and the behaviour every route shares: CORS, security headers and JSON errors.
- **Collection-level tests** (AR-0018) run on every request: each response has an `X-Request-Id`, and every error body matches the contract (`code`, `message`, `requestId` equal to the header).
- **Commands** (AR-0020): `POST /galaxies/:galaxyId/commands` with the dev commands. Run `npm run dev:galaxy` first: it creates the local galaxy whose ID is the environment's `galaxyId` (the ID comes from the seed, so it's always the same), with Commanders `commander-a` (the environment's `commanderId`) and `commander-b`.
- **Views** (AR-0021): `GET /galaxies/:galaxyId/view`, the read path, on the same dev galaxy. **View after a timer** schedules a 1 game hour timer and waits about 10 seconds before it sends, so it takes a moment.
- **Dev** (AR-0022): **Rate limited (429)** uses up the low dev limit on `GET /dev/rate-limit-check` (3 a minute per IP) and checks the 429, its `Retry-After` header and the error body. The general limit on `/galaxies` routes is 300 a minute, which normal use never reaches.
- **Auth** (AR-0025): **Dev token** gets a 15-minute access token for the dev account (`POST /dev/token`, local and test only) and saves it as `{{accessToken}}`; the view requests then show a token working (200), missing (401) and tampered (401). Run `npm run dev:galaxy` once after updating so the dev accounts exist.
- **Session** (AR-0026): run in order. **Sign in (dev)** starts a session (`POST /dev/sign-in`, local and test only); **Refresh** and **Refresh again** rotate the refresh token; **Reuse the first token** replays the used first token and gets 401 `REUSED`, and **Session ended** shows the newest token died with its family. Then the CSRF refusal (403), sign-out, and sign-out-all. These requests turn off Postman's cookie jar and send `Cookie: ar_refresh={{refreshToken}}` by hand, so the walk can replay an old token.
- **Age gate** (AR-0027): run in order. It reads the Terms version, then signs up through `POST /dev/sign-up` (local and test only): adult (201), invalid date (400), outdated Terms (409), under age (403, which sets the `ar_age_refused` cookie), then adult again from the same cookie jar (403). Last, the dev account accepts the current Terms again. To rerun the folder, delete the `ar_age_refused` cookie for localhost in Postman's Cookies dialog.
- **Email and password** (AR-0028): run in order. Sign up with a new email (202), sign up again with the same email (the same 202), and a common password (400). Then sign in (200), sign out (204), sign in again, a wrong password and an unknown email (the same 401). Sign-up turns off the cookie jar so a leftover age marker can't refuse it.
- **Email verification** (AR-0029): run in order. Sign up with a new email, read the dev outbox (`GET /dev/outbox`, local and test only), verify with the token (200), verify again (400, single use), then resend while verified (200, nothing sent).
