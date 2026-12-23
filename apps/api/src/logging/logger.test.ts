import { describe, expect, it } from 'vitest';
import { createLogger, createMemoryLogger } from './logger.js';
import { redact, REDACTED, redactString } from './redact.js';

const NOW = 1_767_225_600_000;

function capture(level: 'debug' | 'info' | 'warn' | 'error' = 'debug') {
  const lines: string[] = [];
  const logger = createLogger({ level, write: (line) => lines.push(line), now: () => NOW });
  return {
    logger,
    lines,
    parsed: () => lines.map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

describe('createLogger', () => {
  it('writes one JSON object per line with time, level and message', () => {
    const { logger, lines, parsed } = capture();
    logger.info('hello', { galaxyId: 'galaxy-1' });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain('\n');
    expect(parsed()[0]).toEqual({
      time: '2026-01-01T00:00:00.000Z',
      level: 'info',
      msg: 'hello',
      galaxyId: 'galaxy-1',
    });
  });

  it('drops lines below its level', () => {
    const { logger, parsed } = capture('warn');
    logger.debug('a');
    logger.info('b');
    logger.warn('c');
    logger.error('d');
    expect(parsed().map((entry) => entry.level)).toEqual(['warn', 'error']);
  });

  it('binds fields on a child logger, such as the request ID', () => {
    const { logger, parsed } = capture();
    const child = logger.child({ requestId: 'r-1' });
    child.info('one');
    child.child({ step: 2 }).warn('two');
    logger.info('three');
    expect(parsed().map(({ requestId, step }) => ({ requestId, step }))).toEqual([
      { requestId: 'r-1', step: undefined },
      { requestId: 'r-1', step: 2 },
      { requestId: undefined, step: undefined },
    ]);
  });

  it('serializes errors with name, message, code and stack', () => {
    const { logger, parsed } = capture();
    const error = Object.assign(new Error('boom'), { code: 'E_BOOM' });
    logger.error('failed', { error });
    const logged = parsed()[0]?.error as Record<string, unknown>;
    expect(logged.name).toBe('Error');
    expect(logged.message).toBe('boom');
    expect(logged.code).toBe('E_BOOM');
    expect(String(logged.stack)).toContain('boom');
  });

  it('survives circular and deep values', () => {
    const { logger, parsed } = capture();
    const loop: Record<string, unknown> = { name: 'loop' };
    loop.self = loop;
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 20; i++) deep = deep.next = {};
    logger.info('odd', { loop, root, big: 10n });
    const entry = parsed()[0] as Record<string, Record<string, unknown>>;
    expect(entry.loop?.self).toBe('[Circular]');
    expect(JSON.stringify(entry.root)).toContain('[Truncated]');
    expect(entry.big).toBe('10');
  });

  it('keeps entries in memory for tests', () => {
    const logger = createMemoryLogger('info');
    logger.debug('skipped');
    logger.info('kept', { password: 'hunter2' });
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0]?.password).toBe(REDACTED);
  });
});

describe('redaction', () => {
  const secrets = {
    password: 'hunter2',
    accessToken: 'tok-123',
    refresh_token: 'tok-456',
    cookie: 'sid=abc',
    authorization: 'Bearer abc.def.ghi',
    apiKey: 'k-1',
    API_KEY: 'k-2',
    key: 'k-3',
    clientSecret: 's-1',
    MONGODB_URI: 'mongodb+srv://u:p@host',
    sessionId: 'sess-1',
    credentials: { user: 'u', pass: 'p' },
    dateOfBirth: '1990-04-02',
    birthDate: '1990-04-02',
  };

  it('removes values under secret-looking keys, at any depth', () => {
    const out = redact({
      fields: secrets,
      nested: { deeper: [{ fields: secrets }] },
      safe: 'visible',
    }) as {
      fields: Record<string, unknown>;
      nested: { deeper: { fields: Record<string, unknown> }[] };
      safe: string;
    };
    for (const key of Object.keys(secrets)) {
      expect(out.fields[key]).toBe(REDACTED);
      expect(out.nested.deeper[0]?.fields[key]).toBe(REDACTED);
    }
    expect(out.safe).toBe('visible');
  });

  it('redacts a whole object stored under a secret-looking key', () => {
    expect(redact({ secrets: { a: 1 } })).toEqual({ secrets: REDACTED });
  });

  it('keeps ordinary keys that merely contain similar words', () => {
    expect(redact({ keyframe: 1, monkey: 'yes', galaxyId: 'g', requestId: 'r' })).toEqual({
      keyframe: 1,
      monkey: 'yes',
      galaxyId: 'g',
      requestId: 'r',
    });
  });

  it('scrubs secrets hiding in free text', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJjb21tYW5kZXIifQ.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
    const text = [
      'connect to mongodb+srv://ar-dev:S3cret!@cluster0.abc.mongodb.net/?retryWrites=true failed',
      'header Bearer abc123.def-456',
      `token ${jwt}`,
      'key sk-ant-api03-ABCDEFGHIJKLMNOPQRST',
      'config password=hunter4 token: "tok-9"',
    ].join('; ');
    const out = redactString(text);
    for (const secret of [
      'S3cret!',
      'ar-dev',
      'abc123',
      jwt,
      'ABCDEFGHIJKLMNOPQRST',
      'hunter4',
      'tok-9',
    ]) {
      expect(out).not.toContain(secret);
    }
    expect(out).toContain('mongodb+srv://[REDACTED]@cluster0.abc.mongodb.net');
    expect(out).toContain('Bearer [REDACTED]');
  });

  it('scrubs error messages and stacks', () => {
    const error = new Error('could not reach mongodb://admin:pw123@db.example:27017');
    const out = redact({ error }) as { error: { message: string; stack: string } };
    expect(out.error.message).not.toContain('pw123');
    expect(out.error.stack).not.toContain('pw123');
  });

  it('never logs a secret through the logger', () => {
    const { logger, lines } = capture();
    logger.error('login failed', {
      headers: { authorization: 'Bearer abc', cookie: 'refresh=xyz' },
      body: { email: 'a@b.c', password: 'hunter2' },
      error: new Error('uri mongodb://u:hunter3@h'),
    });
    const line = lines.join('\n');
    for (const secret of ['Bearer abc', 'refresh=xyz', 'hunter2', 'hunter3']) {
      expect(line).not.toContain(secret);
    }
  });
});
