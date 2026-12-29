import { describe, expect, it } from 'vitest';
import { loadSettings, SettingsError } from './settings.js';
import { generateSigningJwk, publicJwkOf } from './testing/keys.js';

const signingKey = generateSigningJwk('key-2026-12');
const previousKey = publicJwkOf(generateSigningJwk('key-2026-11'));

const valid = {
  APP_ENV: 'local',
  PORT: '4000',
  MONGODB_URI: 'mongodb+srv://user:secret-password@cluster.example.mongodb.net/?retryWrites=true',
  WEB_ORIGIN: 'http://localhost:5173',
  ACCESS_TOKEN_SIGNING_KEY: JSON.stringify(signingKey),
};

function problemsFor(env: Record<string, string | undefined>): readonly string[] {
  try {
    loadSettings(env);
  } catch (error) {
    if (error instanceof SettingsError) return error.problems;
    throw error;
  }
  throw new Error('Expected loadSettings to throw.');
}

describe('loadSettings', () => {
  it('accepts valid settings and renames them', () => {
    expect(loadSettings(valid)).toEqual({
      appEnv: 'local',
      port: 4000,
      mongodbUri: valid.MONGODB_URI,
      webOrigin: 'http://localhost:5173',
      logLevel: 'info',
      trustProxyHops: 0,
      accessTokenSigningKey: signingKey,
      accessTokenPreviousKeys: [],
      termsVersion: '1',
      devTools: true,
      aiText: false,
    });
  });

  it('turns AI text off by default in local and test, on in staging and production, and lets AI_TEXT choose', () => {
    for (const env of ['local', 'test'] as const) {
      expect(loadSettings({ ...valid, APP_ENV: env }).aiText).toBe(false);
      expect(loadSettings({ ...valid, APP_ENV: env, AI_TEXT: 'on' }).aiText).toBe(true);
    }
    for (const env of ['staging', 'production'] as const) {
      expect(loadSettings({ ...valid, APP_ENV: env, DEV_TOOLS: undefined }).aiText).toBe(true);
      expect(loadSettings({ ...valid, APP_ENV: env, AI_TEXT: 'off' }).aiText).toBe(false);
    }
    expect(() => loadSettings({ ...valid, AI_TEXT: 'maybe' })).toThrow(/AI_TEXT/);
  });

  it('turns dev tools on by default only in local and test, and lets DEV_TOOLS=off turn them off', () => {
    for (const env of ['local', 'test'] as const) {
      expect(loadSettings({ ...valid, APP_ENV: env }).devTools).toBe(true);
      expect(loadSettings({ ...valid, APP_ENV: env, DEV_TOOLS: 'off' }).devTools).toBe(false);
      expect(loadSettings({ ...valid, APP_ENV: env, DEV_TOOLS: 'on' }).devTools).toBe(true);
    }
    for (const env of ['staging', 'production'] as const) {
      expect(loadSettings({ ...valid, APP_ENV: env }).devTools).toBe(false);
      expect(loadSettings({ ...valid, APP_ENV: env, DEV_TOOLS: 'off' }).devTools).toBe(false);
    }
  });

  it('turns Google sign-in on with both its client settings, and refuses just one', () => {
    expect(loadSettings(valid).google).toBeUndefined();
    const google = {
      GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'shh',
    };
    expect(loadSettings({ ...valid, ...google }).google).toEqual({
      clientId: 'client.apps.googleusercontent.com',
      clientSecret: 'shh',
    });
    const onlyId = problemsFor({ ...valid, GOOGLE_CLIENT_ID: 'client' });
    expect(onlyId).toEqual([
      'GOOGLE_CLIENT_SECRET is required when the other GOOGLE setting is set (set both, or neither).',
    ]);
    const onlySecret = problemsFor({ ...valid, GOOGLE_CLIENT_SECRET: 'shh' });
    expect(onlySecret[0]).toMatch(/^GOOGLE_CLIENT_ID is required/);
    expect(JSON.stringify(onlySecret)).not.toContain('shh');
  });

  it('turns Discord sign-in on with both its client settings, and refuses just one', () => {
    expect(loadSettings(valid).discord).toBeUndefined();
    expect(
      loadSettings({ ...valid, DISCORD_CLIENT_ID: '1234', DISCORD_CLIENT_SECRET: 'shh' }).discord,
    ).toEqual({ clientId: '1234', clientSecret: 'shh' });
    expect(problemsFor({ ...valid, DISCORD_CLIENT_ID: '1234' })).toEqual([
      'DISCORD_CLIENT_SECRET is required when the other DISCORD setting is set (set both, or neither).',
    ]);
  });

  it('refuses to start with DEV_TOOLS=on in staging or production', () => {
    for (const env of ['staging', 'production'] as const) {
      expect(problemsFor({ ...valid, APP_ENV: env, DEV_TOOLS: 'on' })).toEqual([
        `DEV_TOOLS: dev tools are refused when APP_ENV is ${env}. Remove DEV_TOOLS or set it to off.`,
      ]);
    }
    expect(problemsFor({ ...valid, DEV_TOOLS: 'yes' })[0]).toMatch(/^DEV_TOOLS: /);
  });

  it('uses a throwaway DATABASE_NAME only in test, and only astral-reach-test-* names', () => {
    expect(loadSettings({ ...valid, APP_ENV: 'test' }).databaseName).toBeUndefined();
    const name = 'astral-reach-test-e2e-1a2b3c4d';
    expect(loadSettings({ ...valid, APP_ENV: 'test', DATABASE_NAME: name }).databaseName).toBe(
      name,
    );
    for (const env of ['local', 'staging', 'production'] as const) {
      expect(problemsFor({ ...valid, APP_ENV: env, DATABASE_NAME: name })).toEqual([
        `DATABASE_NAME: only APP_ENV test may use another database (APP_ENV is ${env}).`,
      ]);
    }
    for (const bad of ['astral-reach-local', 'astral-reach-test', 'Astral-Reach-Test-x']) {
      expect(problemsFor({ ...valid, APP_ENV: 'test', DATABASE_NAME: bad })[0]).toMatch(
        /^DATABASE_NAME: Must be a throwaway test database/,
      );
    }
  });

  it('reads WEB_APP_DIR only when set', () => {
    expect(loadSettings(valid).webAppDir).toBeUndefined();
    expect(loadSettings({ ...valid, WEB_APP_DIR: '' }).webAppDir).toBeUndefined();
    expect(loadSettings({ ...valid, WEB_APP_DIR: ' apps/web/dist ' }).webAppDir).toBe(
      'apps/web/dist',
    );
  });

  it('trusts one proxy hop by default only in staging and production', () => {
    expect(loadSettings({ ...valid, APP_ENV: 'local' }).trustProxyHops).toBe(0);
    expect(loadSettings({ ...valid, APP_ENV: 'test' }).trustProxyHops).toBe(0);
    expect(loadSettings({ ...valid, APP_ENV: 'staging' }).trustProxyHops).toBe(1);
    expect(loadSettings({ ...valid, APP_ENV: 'production' }).trustProxyHops).toBe(1);
    expect(
      loadSettings({ ...valid, APP_ENV: 'production', TRUST_PROXY_HOPS: '2' }).trustProxyHops,
    ).toBe(2);
    expect(loadSettings({ ...valid, TRUST_PROXY_HOPS: '' }).trustProxyHops).toBe(0);
    expect(problemsFor({ ...valid, TRUST_PROXY_HOPS: '-1' })[0]).toMatch(/^TRUST_PROXY_HOPS: /);
    expect(problemsFor({ ...valid, TRUST_PROXY_HOPS: 'many' })[0]).toMatch(/^TRUST_PROXY_HOPS: /);
  });

  it('accepts LOG_LEVEL and rejects unknown levels', () => {
    expect(loadSettings({ ...valid, LOG_LEVEL: 'debug' }).logLevel).toBe('debug');
    expect(problemsFor({ ...valid, LOG_LEVEL: 'verbose' })[0]).toMatch(/^LOG_LEVEL: /);
  });

  it('defaults TERMS_VERSION to 1 and rejects odd versions', () => {
    expect(loadSettings({ ...valid, TERMS_VERSION: '2026-12.a' }).termsVersion).toBe('2026-12.a');
    expect(problemsFor({ ...valid, TERMS_VERSION: 'v 2' })[0]).toMatch(/^TERMS_VERSION: /);
  });

  it('accepts every APP_ENV and a plain mongodb:// URI', () => {
    for (const appEnv of ['local', 'test', 'staging', 'production']) {
      const settings = loadSettings({
        ...valid,
        APP_ENV: appEnv,
        MONGODB_URI: 'mongodb://localhost:27017',
      });
      expect(settings.appEnv).toBe(appEnv);
    }
  });

  it('defaults PORT to 3000 when unset or empty', () => {
    expect(loadSettings({ ...valid, PORT: undefined }).port).toBe(3000);
    expect(loadSettings({ ...valid, PORT: '' }).port).toBe(3000);
  });

  it('ignores unrelated environment variables', () => {
    expect(loadSettings({ ...valid, MONGODB_PASSWORD: 'x', PATH: '/bin' }).appEnv).toBe('local');
  });

  it('returns frozen settings', () => {
    expect(Object.isFrozen(loadSettings(valid))).toBe(true);
  });

  it('reports every missing setting by name', () => {
    expect(problemsFor({})).toEqual([
      'APP_ENV is required.',
      'MONGODB_URI is required.',
      'WEB_ORIGIN is required.',
      'ACCESS_TOKEN_SIGNING_KEY is required. Run `npm run auth:keygen` and add its ACCESS_TOKEN_SIGNING_KEY=… line to .env (or the Render dashboard).',
    ]);
    expect(problemsFor({ ...valid, APP_ENV: '' })).toEqual(['APP_ENV is required.']);
  });

  it('rejects invalid values', () => {
    expect(problemsFor({ ...valid, APP_ENV: 'dev' })[0]).toMatch(/^APP_ENV: /);
    expect(problemsFor({ ...valid, PORT: 'eighty' })[0]).toMatch(/^PORT: /);
    expect(problemsFor({ ...valid, PORT: '70000' })[0]).toMatch(/^PORT: /);
    expect(problemsFor({ ...valid, PORT: '80.5' })[0]).toMatch(/^PORT: /);
    expect(problemsFor({ ...valid, MONGODB_URI: 'postgres://db' })[0]).toMatch(/^MONGODB_URI: /);
    for (const origin of [
      'localhost:5173',
      'http://localhost:5173/',
      'http://localhost:5173/app',
      'ftp://example.com',
      'not a url',
    ]) {
      expect(problemsFor({ ...valid, WEB_ORIGIN: origin })[0]).toMatch(/^WEB_ORIGIN: /);
    }
  });

  it('reads the signing key and any previous public keys as JWK JSON', () => {
    const settings = loadSettings({
      ...valid,
      ACCESS_TOKEN_PREVIOUS_KEYS: JSON.stringify([previousKey]),
    });
    expect(settings.accessTokenPreviousKeys).toEqual([previousKey]);

    const publicOnly = publicJwkOf(signingKey);
    const bad: [Record<string, string>, RegExp][] = [
      [{ ACCESS_TOKEN_SIGNING_KEY: 'not json' }, /^ACCESS_TOKEN_SIGNING_KEY: Must be an Ed25519/],
      [{ ACCESS_TOKEN_SIGNING_KEY: JSON.stringify(publicOnly) }, /^ACCESS_TOKEN_SIGNING_KEY/],
      [
        { ACCESS_TOKEN_SIGNING_KEY: JSON.stringify({ ...signingKey, crv: 'P-256' }) },
        /^ACCESS_TOKEN_SIGNING_KEY/,
      ],
      [{ ACCESS_TOKEN_PREVIOUS_KEYS: JSON.stringify(previousKey) }, /^ACCESS_TOKEN_PREVIOUS_KEYS/],
    ];
    for (const [env, problem] of bad) {
      expect(problemsFor({ ...valid, ...env })[0]).toMatch(problem);
    }
  });

  it('never puts a setting value in the error message', () => {
    try {
      loadSettings({ ...valid, APP_ENV: 'nope', MONGODB_URI: 'http://user:secret-password@x' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(SettingsError);
      const message = (error as Error).message;
      expect(message).toContain('APP_ENV');
      expect(message).toContain('MONGODB_URI');
      expect(message).not.toContain('secret-password');
    }
    // Not even a broken key: no part of its text appears.
    const broken = `{"kty":"OKP","crv":"Ed25519","d":"${signingKey.d}"`;
    const problems = problemsFor({ ...valid, ACCESS_TOKEN_SIGNING_KEY: broken }).join('\n');
    expect(problems).toContain('ACCESS_TOKEN_SIGNING_KEY');
    expect(problems).not.toContain(signingKey.d);
  });
});
