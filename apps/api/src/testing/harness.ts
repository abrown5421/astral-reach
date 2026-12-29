// The API test harness (AR-0016). Every API test file can run the real app against a real
// database with a controllable clock:
//
//   const api = useTestApi();            // registers beforeAll/afterAll for this file
//   it('...', async () => {
//     const body = await api().get('/health', HealthResponseSchema);
//     api().clock.advance(6 * 60 * 60 * 1000); // what the app sees as "now" moves 6 hours
//   });
//
// Each file gets a fresh `astral-reach-test-<random>` database, dropped when the file finishes,
// and its own server on a random port with APP_ENV=test. A second instance can share the first
// one's database (`sameDatabaseAs`) to test what two servers share, like rate-limit counters.
//
// A test that relies on a document with a TTL index surviving (refresh tokens, email tokens,
// rate-limit counters) must start at `TTL_SAFE_CLOCK_START`. MongoDB's TTL monitor deletes by
// real time, so documents dated on the default clock (2026-01-01) are already expired, and the
// rate-limit test speeds the monitor up to once a second for the whole server.

import { createInviteStore, INVITES, type InviteStore } from '../stores/invites.js';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll } from 'vitest';
import type { JWTVerifyGetKey } from 'jose';
import type { z } from 'zod';
import { createApp } from '../app.js';
import { collectionsFor, openDatabase, type Database } from '../database/index.js';
import { createOutboxMailer, DEV_OUTBOX } from '../email/mailer.js';
import {
  createEmailTokenStore,
  EMAIL_TOKENS,
  type EmailTokenStore,
} from '../stores/email-tokens.js';
import { createMemoryLogger, type MemoryLogger } from '../logging/logger.js';
import { listen, shutdown } from '../server.js';
import { createDevClockStore, DEV_CLOCK } from '../stores/dev-clock.js';
import {
  createDevScenarioStore,
  DEV_SCENARIOS,
  type DevScenarioStore,
} from '../stores/dev-scenarios.js';
import { memoryScenarioLibrary, type ScenarioLibrary } from '../dev/scenario-library.js';
import { createGalaxyStore, GALAXIES, type GalaxyStore } from '../stores/galaxies.js';
import { createRateLimitStore, RATE_LIMITS } from '../stores/rate-limits.js';
import { ACCOUNTS, createAccountStore, type AccountStore } from '../stores/accounts.js';
import {
  createRefreshTokenStore,
  REFRESH_TOKENS,
  type RefreshTokenStore,
} from '../stores/refresh-tokens.js';
import { signingKeys } from '../auth/keys.js';
import { createAccessTokens, type AccessTokens } from '../auth/tokens.js';
import type { GalaxyState, TemplateVersions } from '@astral-reach/sim';
import type { GameRules } from '../game/rules.js';
import { createTextStore, TEXTS, type TextStore } from '../stores/texts.js';
import type { AiTextWriter } from '../text/ai-writer.js';
import type { Settings } from '../settings.js';
import { createTestClock, type TestClock } from './clock.js';
import { assertTestDatabase, testMongoUri, uniqueTestDatabaseName } from './mongo.js';
import { TEST_AUTH_SETTINGS } from './keys.js';

/** The web origin test servers allow; send it as `Origin` to act as the browser client. */
export const TEST_WEB_ORIGIN = 'http://localhost:5173';

export interface TestApi {
  /** `http://127.0.0.1:<port>`. */
  readonly baseUrl: string;
  readonly settings: Settings;
  /** The test database's name (`astral-reach-test-<random>`). */
  readonly databaseName: string;
  readonly database: Database;
  readonly clock: TestClock;
  /** The galaxy store the app uses, for arranging galaxies. */
  readonly galaxies: GalaxyStore<GalaxyState>;
  /** Where scenario-loaded galaxies came from (AR-0043). */
  readonly devScenarios: DevScenarioStore;
  /** The account store the app uses, for arranging accounts. */
  readonly accounts: AccountStore;
  /** Stored text records (AR-0066). */
  readonly texts: TextStore;
  /** Invite codes (AR-0095). */
  readonly invites: InviteStore;
  /** The refresh-token store the app uses. */
  readonly refreshTokens: RefreshTokenStore;
  /** Email verification and reset tokens. */
  readonly emailTokens: EmailTokenStore;
  /** Signs and checks access tokens with the app's own key and clock. */
  readonly tokens: AccessTokens;
  /** Everything the app logged, as parsed JSON lines (after redaction). */
  readonly logger: MemoryLogger;
  /** Sends a request and returns the raw response. */
  request(path: string, init?: RequestInit): Promise<Response>;
  /** GET, expecting `status` (default 200); returns the body parsed with `schema`. */
  get<S extends z.ZodType>(path: string, schema: S, options?: ExpectOptions): Promise<z.output<S>>;
  /** POST a JSON body, expecting `status` (default 200); returns the body parsed with `schema`. */
  post<S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
    options?: ExpectOptions,
  ): Promise<z.output<S>>;
  /** Stops the server and drops the test database (unless it was shared from another instance). */
  close(): Promise<void>;
}

export interface ExpectOptions {
  readonly status?: number;
  readonly headers?: Record<string, string>;
}

export interface TestApiOptions {
  /** Where the test clock starts. */
  readonly clockStart?: number;
  /** Wraps the galaxy store the app uses (to delay or fail calls in concurrency tests). */
  readonly wrapGalaxies?: (store: GalaxyStore<GalaxyState>) => GalaxyStore<GalaxyState>;
  /** Use this instance's database instead of a new one; it stays the owner and drops it. */
  readonly sameDatabaseAs?: TestApi;
  /** The scenario files the dev routes see (AR-0043); none by default. */
  readonly scenarios?: ScenarioLibrary;
  /** Settings to override, e.g. `trustProxyHops`, `webOrigin`, `devTools` or `aiText`. */
  readonly settings?: Partial<
    Pick<Settings, 'trustProxyHops' | 'webOrigin' | 'devTools' | 'aiText' | 'google' | 'discord'>
  >;
  /** `fetch` for provider sign-in (AR-0031): recorded provider answers. */
  readonly oauthFetch?: typeof fetch;
  /** Google's ID-token keys: a local test key set. */
  readonly googleKeys?: JWTVerifyGetKey;
  /** The AI writer hook (AR-0066); runs only with `aiText` on. */
  readonly aiWriter?: AiTextWriter;
  /** The game rules the app plays by; the test rules by default. */
  readonly rules?: GameRules;
  /** Template versions (AR-0066); the registered ones by default. */
  readonly templates?: TemplateVersions;
  /**
   * A starting region's arrival system (AR-0093). Tests use a quick stand-in by default
   * (`arrival-<region>`); pass `'generated'` for the real one (about half a second a galaxy).
   */
  readonly arrivalSystemOf?: 'generated' | ((state: GalaxyState, regionIndex: number) => string);
}

/** The stand-in arrival system tests use: no generation. */
export const testArrivalSystem = (_state: GalaxyState, regionIndex: number): string =>
  `arrival-${regionIndex}`;

/** Thrown when a response has the wrong status or a body that doesn't match its schema. */
export class ResponseMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResponseMismatchError';
  }
}

/** Checks a response's status and parses its JSON body with `schema`. */
export async function expectJson<S extends z.ZodType>(
  response: Response,
  schema: S,
  status = 200,
): Promise<z.output<S>> {
  const text = await response.text();
  const where = `${response.status} from ${response.url}`;
  if (response.status !== status) {
    throw new ResponseMismatchError(`Expected status ${status}, got ${where}: ${text}`);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ResponseMismatchError(`Expected a JSON body, got ${where}: ${text}`);
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.') || '(body)'}: ${i.message}`);
    throw new ResponseMismatchError(
      `Body of ${where} doesn't match its schema: ${issues.join('; ')}`,
    );
  }
  return result.data;
}

/** Starts the app on a random port against a fresh test database. Call `close()` when done. */
export async function startTestApi(options: TestApiOptions = {}): Promise<TestApi> {
  const owner = options.sameDatabaseAs === undefined;
  const databaseName = options.sameDatabaseAs?.databaseName ?? uniqueTestDatabaseName();
  const mongodbUri = testMongoUri();
  const settings: Settings = Object.freeze({
    appEnv: 'test',
    port: 0,
    mongodbUri,
    webOrigin: TEST_WEB_ORIGIN,
    logLevel: 'debug',
    trustProxyHops: 0,
    devTools: true,
    aiText: false,
    ...TEST_AUTH_SETTINGS,
    ...options.settings,
  });
  const logger = createMemoryLogger();
  const database = openDatabase({ uri: mongodbUri, appEnv: 'test', databaseName, logger });
  const clock = createTestClock(options.clockStart);
  const galaxies = createGalaxyStore(database.collection(GALAXIES));
  const rateLimits = createRateLimitStore(database.collection(RATE_LIMITS));
  const accounts = createAccountStore(database.collection(ACCOUNTS));
  const refreshTokens = createRefreshTokenStore(database.collection(REFRESH_TOKENS));
  const emailTokens = createEmailTokenStore(database.collection(EMAIL_TOKENS));
  const texts = createTextStore(database.collection(TEXTS));
  const invites = createInviteStore(database.collection(INVITES));
  const devOutbox = database.collection(DEV_OUTBOX);
  const devClock = createDevClockStore(database.collection(DEV_CLOCK));
  const devScenarios = createDevScenarioStore(database.collection(DEV_SCENARIOS));
  const mailer = createOutboxMailer(devOutbox, { logger, serverNow: clock.serverNow });
  const tokens = createAccessTokens(
    signingKeys(settings.accessTokenSigningKey, settings.accessTokenPreviousKeys),
    clock.serverNow,
  );

  let server: Server;
  try {
    await database.ensureIndexes(collectionsFor('test'));
    const app = createApp({
      settings,
      ping: database.ping,
      serverNow: clock.serverNow,
      logger,
      galaxies: options.wrapGalaxies ? options.wrapGalaxies(galaxies) : galaxies,
      rateLimits,
      accounts,
      refreshTokens,
      emailTokens,
      mailer,
      devOutbox,
      devClock,
      devScenarios,
      scenarios: options.scenarios ?? memoryScenarioLibrary({}),
      texts,
      invites,
      ...(options.aiWriter === undefined ? {} : { aiWriter: options.aiWriter }),
      ...(options.rules === undefined ? {} : { rules: options.rules }),
      ...(options.templates === undefined ? {} : { templates: options.templates }),
      ...(options.oauthFetch === undefined ? {} : { oauthFetch: options.oauthFetch }),
      ...(options.arrivalSystemOf === 'generated'
        ? {}
        : { arrivalSystemOf: options.arrivalSystemOf ?? testArrivalSystem }),
      ...(options.googleKeys === undefined ? {} : { googleKeys: options.googleKeys }),
      // Provider tokens and flows follow the test clock too.
      realNow: clock.serverNow,
    });
    server = await listen(app, 0);
  } catch (error) {
    await database.close();
    throw error;
  }
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const request = (path: string, init?: RequestInit) => fetch(`${baseUrl}${path}`, init);

  return {
    baseUrl,
    settings,
    databaseName,
    database,
    clock,
    galaxies,
    devScenarios,
    accounts,
    texts,
    invites,
    refreshTokens,
    emailTokens,
    tokens,
    logger,
    request,
    async get(path, schema, opts = {}) {
      const response = await request(path, { headers: opts.headers ?? {} });
      return expectJson(response, schema, opts.status ?? 200);
    },
    async post(path, body, schema, opts = {}) {
      const response = await request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...opts.headers },
        body: JSON.stringify(body),
      });
      return expectJson(response, schema, opts.status ?? 200);
    },
    async close() {
      await shutdown(server, async () => {
        assertTestDatabase(databaseName);
        try {
          if (owner) await database.db.dropDatabase();
        } finally {
          await database.close();
        }
      });
    },
  };
}

/**
 * Starts one test API for the current test file (beforeAll) and closes it afterward (afterAll).
 * Returns a getter, since the API exists only once the file's tests start.
 */
export function useTestApi(options: TestApiOptions = {}): () => TestApi {
  let api: TestApi | undefined;
  beforeAll(async () => {
    api = await startTestApi(options);
  });
  afterAll(async () => {
    await api?.close();
  });
  return () => {
    if (api === undefined) throw new Error('The test API is only available inside tests.');
    return api;
  };
}
