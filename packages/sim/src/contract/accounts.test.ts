import { describe, expect, it } from 'vitest';
import {
  AccountCommandersSchema,
  AccountIdSchema,
  AccountRoleSchema,
  AccountSettingsSchema,
  AccountStatusSchema,
} from './accounts.js';
import { passwordProblem } from './passwords.js';

const galaxy = (c: string) => `galaxy-${c.repeat(32)}`;

describe('account contract', () => {
  it('accepts only in-house account IDs, never provider IDs', () => {
    expect(AccountIdSchema.safeParse(`account-${'0f'.repeat(16)}`).success).toBe(true);
    for (const id of ['google-oauth2|123', 'account-XYZ', `account-${'a'.repeat(31)}`, '']) {
      expect(AccountIdSchema.safeParse(id).success).toBe(false);
    }
  });

  it('links each Commander once; a second link to a galaxy is a rejoin (0082 56f)', () => {
    const link = (g: string, commanderId: string) => ({
      galaxyId: galaxy(g),
      commanderId,
      joinedAt: 1,
    });
    expect(AccountCommandersSchema.safeParse([link('a', 'x'), link('b', 'y')]).success).toBe(true);
    expect(AccountCommandersSchema.safeParse([link('a', 'x'), link('a', 'y')]).success).toBe(true);
    const twice = AccountCommandersSchema.safeParse([link('a', 'x'), link('a', 'x')]);
    expect(twice.success).toBe(false);
    expect(twice.error?.issues[0]?.message).toMatch(/links each Commander once/);
  });

  it('names the roles, statuses and (for now empty) settings', () => {
    expect(AccountRoleSchema.options).toEqual(['player', 'admin']);
    expect(AccountStatusSchema.options).toEqual(['active', 'closed', 'deleted']);
    expect(AccountSettingsSchema.safeParse({}).success).toBe(true);
    expect(AccountSettingsSchema.safeParse({ unknown: true }).success).toBe(false);
  });
});

describe('passwordProblem (shared rules)', () => {
  it('accepts long passwords with no composition rules', () => {
    expect(passwordProblem('purple elephants dance')).toBeUndefined();
    expect(passwordProblem('🚀🚀🌕 to the moon')).toBeUndefined();
  });

  it('refuses short, long, repeated and personal passwords', () => {
    expect(passwordProblem('elevenchars')).toBe('Use at least 12 characters.');
    expect(passwordProblem('x'.repeat(129))).toBe('Use at most 128 characters.');
    expect(passwordProblem('aaaaaaaaaaaaaa')).toBe("Don't use one character repeated.");
    expect(passwordProblem('vale-orbit-2026-x', { email: 'Vale@example.com' })).toBe(
      "Don't build the password from your email address.",
    );
    expect(passwordProblem('my commander ash!!', { displayName: 'Commander Ash' })).toBe(
      "Don't build the password from your display name.",
    );
  });

  it('asks the caller whether a password is common', () => {
    expect(passwordProblem('Qwerty123456', {}, (lower) => lower === 'qwerty123456')).toBe(
      'That password is too common. Choose another.',
    );
  });
});
