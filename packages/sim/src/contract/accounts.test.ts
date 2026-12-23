import { describe, expect, it } from 'vitest';
import {
  AccountCommandersSchema,
  AccountIdSchema,
  AccountRoleSchema,
  AccountSettingsSchema,
  AccountStatusSchema,
} from './accounts.js';

const galaxy = (c: string) => `galaxy-${c.repeat(32)}`;

describe('account contract', () => {
  it('accepts only in-house account IDs, never provider IDs', () => {
    expect(AccountIdSchema.safeParse(`account-${'0f'.repeat(16)}`).success).toBe(true);
    for (const id of ['google-oauth2|123', 'account-XYZ', `account-${'a'.repeat(31)}`, '']) {
      expect(AccountIdSchema.safeParse(id).success).toBe(false);
    }
  });

  it('allows at most one Commander per galaxy', () => {
    const link = (g: string, commanderId: string) => ({
      galaxyId: galaxy(g),
      commanderId,
      joinedAt: 1,
    });
    expect(AccountCommandersSchema.safeParse([link('a', 'x'), link('b', 'y')]).success).toBe(true);
    const twice = AccountCommandersSchema.safeParse([link('a', 'x'), link('a', 'y')]);
    expect(twice.success).toBe(false);
    expect(twice.error?.issues[0]?.message).toMatch(/one Commander per galaxy/);
  });

  it('names the roles, statuses and (for now empty) settings', () => {
    expect(AccountRoleSchema.options).toEqual(['player', 'admin']);
    expect(AccountStatusSchema.options).toEqual(['active', 'closed', 'deleted']);
    expect(AccountSettingsSchema.safeParse({}).success).toBe(true);
    expect(AccountSettingsSchema.safeParse({ unknown: true }).success).toBe(false);
  });
});
