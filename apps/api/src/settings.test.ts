import { describe, expect, it } from 'vitest';
import { loadSettings, SettingsError } from './settings.js';

const valid = {
  APP_ENV: 'local',
  PORT: '4000',
  MONGODB_URI: 'mongodb+srv://user:secret-password@cluster.example.mongodb.net/?retryWrites=true',
  WEB_ORIGIN: 'http://localhost:5173',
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
    });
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
  });
});
