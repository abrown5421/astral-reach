// The display name rule and profile schemas (AR-0035).

import { describe, expect, it } from 'vitest';
import { tuning } from '../tuning/index.js';
import {
  DisplayNameSchema,
  displayNameProblem,
  normalizeDisplayName,
  ProfileUpdateSchema,
} from './profile.js';

/** ROT13, so blocked samples aren't in the repo in plain text (as in the blocklist tests). */
const decode = (text: string) =>
  text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });

describe('displayNameProblem', () => {
  it('accepts ordinary names, in any script', () => {
    for (const name of [
      'Ash',
      'Commander Vale',
      'Nova-7',
      'Zoë Kapoor',
      '星海の旅人',
      'Ana María',
    ]) {
      expect(displayNameProblem(name), name).toBeUndefined();
    }
  });

  it('applies the length limits from tuning, counting characters', () => {
    const min = tuning.engine.displayNameMinLength.value;
    const max = tuning.engine.displayNameMaxLength.value;
    expect(displayNameProblem('a'.repeat(min - 1))).toBe(`Use at least ${min} characters.`);
    expect(displayNameProblem('  ab  ')).toBe(`Use at least ${min} characters.`);
    expect(displayNameProblem('🚀'.repeat(max))).toBeUndefined();
    expect(displayNameProblem('x'.repeat(max + 1))).toBe(`Use at most ${max} characters.`);
  });

  it('refuses invisible and control characters', () => {
    expect(displayNameProblem('Ash\u0000Vale')).toBe('Use visible characters only.');
    expect(displayNameProblem('Ash​Vale')).toBe('Use visible characters only.');
  });

  it('refuses names on the blocklist, naming only the category', () => {
    const problem = displayNameProblem(decode('Pbzznaqre A1ttre'));
    expect(problem).toBe('That contains a slur. Choose something else.');
    expect(displayNameProblem(decode('UrvyUvgyre'))).toBe(
      'That contains a hate term. Choose something else.',
    );
  });
});

describe('DisplayNameSchema', () => {
  it('stores names trimmed, with single spaces', () => {
    expect(normalizeDisplayName('  Commander   Vale ')).toBe('Commander Vale');
    expect(DisplayNameSchema.parse('  Commander \t Vale ')).toBe('Commander Vale');
  });

  it('refuses with the rule as the message', () => {
    const result = DisplayNameSchema.safeParse('ab');
    expect(result.error?.issues[0]?.message).toBe('Use at least 3 characters.');
  });
});

describe('ProfileUpdateSchema', () => {
  it('needs something to change, and only known fields', () => {
    expect(ProfileUpdateSchema.safeParse({}).success).toBe(false);
    expect(ProfileUpdateSchema.safeParse({ email: 'x@example.com' }).success).toBe(false);
    expect(ProfileUpdateSchema.safeParse({ settings: { theme: 'dark' } }).success).toBe(false);
    expect(ProfileUpdateSchema.parse({ settings: {} })).toEqual({ settings: {} });
    expect(ProfileUpdateSchema.parse({ displayName: ' Vale  Ash ' })).toEqual({
      displayName: 'Vale Ash',
    });
  });
});
