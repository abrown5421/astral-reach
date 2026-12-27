# web-e2e

The browser tests (AR-0062, [0051](../../docs/lore/decisions/0051-dev-workflow-and-testing.md)): Playwright over a small set of key flows, usually starting from a scenario. Most behavior is tested in the sim; keep this suite small.

## Running it

`npm run e2e` (or `npx nx run web-e2e:e2e`). It builds the sim, the API and the web app, then Playwright:

1. starts the API on port 3021 with `APP_ENV=test`, dev tools on, a signing key made for the run, and a fresh database, `astral-reach-test-e2e-<random>` (the API's `DATABASE_NAME` setting);
2. starts the web dev server on port 5183, forwarding `/api` to that API;
3. runs `tests/*.spec.ts` in Chromium, one test at a time (they share the dev clock);
4. stops both servers and drops the database.

The ports are the suite's own, so it runs beside `npm run api` and `npm run web`. Locally the API reads `MONGODB_URI` from the repo `.env`, as the API's database tests do; `MONGODB_TEST_URI` overrides it (CI sets it to its MongoDB container). A run that stops early, such as a server that won't start, skips its teardown, so the next run's setup drops any `astral-reach-test-e2e-*` database left behind.

The first run needs the browser: `npx playwright install chromium`.

## Failures

A failing test keeps its trace and screenshot in `apps/web-e2e/test-results/<test>/`. Open the trace with `npx playwright show-trace <path>/trace.zip`. In CI the `e2e` job uploads them as the `playwright-results` artifact.

## Helpers

`tests/dev.ts` wraps the API's dev tools:

- `loadScenario(request, name)` loads a scenario and returns its galaxy and Commanders; `commander(loaded, label)` picks one.
- `signInAs(page, accountId)` signs the browser in as a dev account; the next page load starts the session.
- `skipTime(request, commanderId, { real } | { game })` moves the dev clock forward; `resetClock` puts it back.

## CI

The `e2e` job in `.github/workflows/ci.yml` runs when `web-e2e` is affected: a change to the suite, the API, the web app or the sim. It installs Chromium, runs the suite against the MongoDB service container, and uploads the results if it fails.
