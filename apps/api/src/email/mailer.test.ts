// The mailer choice and templates (AR-0029, 0110).

import { describe, expect, it } from 'vitest';
import { collectionsFor } from '../database/collections.js';
import { createMemoryLogger } from '../logging/logger.js';
import { createUnconfiguredMailer, DEV_OUTBOX, usesDevOutbox } from './mailer.js';
import { passwordResetMessage, signUpEmailTakenMessage, verifyEmailMessage } from './templates.js';

describe('which mailer', () => {
  it('uses the dev outbox only in local and test', () => {
    expect(usesDevOutbox('local')).toBe(true);
    expect(usesDevOutbox('test')).toBe(true);
    expect(usesDevOutbox('staging')).toBe(false);
    expect(usesDevOutbox('production')).toBe(false);
  });

  it('creates the outbox collection only in local and test', () => {
    expect(collectionsFor('test')).toContain(DEV_OUTBOX);
    expect(collectionsFor('staging')).not.toContain(DEV_OUTBOX);
    expect(collectionsFor('production')).not.toContain(DEV_OUTBOX);
  });

  it('the not-configured mailer sends nothing and logs the kind, never the address', async () => {
    const logger = createMemoryLogger();
    await createUnconfiguredMailer(logger).send(
      verifyEmailMessage({
        to: 'player@example.com',
        displayName: 'Ash',
        webOrigin: 'https://app.example',
        token: 'secret-token-value',
        validHours: 24,
      }),
    );
    expect(logger.entries).toEqual([
      expect.objectContaining({ level: 'warn', msg: 'email-not-sent', kind: 'verify-email' }),
    ]);
    const logged = JSON.stringify(logger.entries);
    expect(logged).not.toContain('player@example.com');
    expect(logged).not.toContain('secret-token-value');
  });
});

describe('templates', () => {
  const input = {
    to: 'player@example.com',
    displayName: 'Commander Ash',
    webOrigin: 'http://localhost:5173',
    token: 'abc_DEF-123',
    validHours: 24,
  };

  it('verification: plain text with a link to the web app carrying the token', () => {
    const email = verifyEmailMessage(input);
    expect(email).toMatchObject({
      to: 'player@example.com',
      kind: 'verify-email',
      link: 'http://localhost:5173/verify-email?token=abc_DEF-123',
    });
    expect(email.text).toContain('Hello Commander Ash,');
    expect(email.text).toContain(email.link);
    expect(email.text).toContain('24 hours');
    expect(email.text).not.toMatch(/<[a-z]/i);
  });

  it('password reset: a link to the reset page', () => {
    const email = passwordResetMessage({ ...input, validHours: 1 });
    expect(email.link).toBe('http://localhost:5173/reset-password?token=abc_DEF-123');
    expect(email.text).toContain('1 hour,');
  });

  it('sign-up with a taken email: no link to act on, a pointer to sign in', () => {
    const email = signUpEmailTakenMessage({ ...input, displayName: null });
    expect(email.link).toBeUndefined();
    expect(email.text).toMatch(/^Hello,/);
    expect(email.text).toContain('http://localhost:5173/sign-in');
  });
});
