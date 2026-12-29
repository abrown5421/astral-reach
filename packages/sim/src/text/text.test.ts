import { describe, expect, it } from 'vitest';
import { withoutKey } from '../testing/without-key.js';
import { z } from 'zod';
import { DOCUMENT_TYPES } from '../documents.js';
import { checkMigrationChain, migrate } from '../storage/index.js';
import { createGalaxyState } from '../galaxy/index.js';
import { CURRENT_GENERATOR_VERSION } from '../generators/registry.js';
import { rootSeed } from '../seed/index.js';
import { gameRules } from '../rules/index.js';
import {
  checkFacts,
  defineInlineTexts,
  defineTextType,
  defineTextTypeRegistry,
  parseTextSlotId,
  TEXT_DOCUMENT,
  TEXT_TIERS,
  textSlot,
  textSlotId,
  TextRecordSchema,
  TextSlotKeySchema,
  textRequest,
} from './index.js';

const GALAXY = `galaxy-${'a'.repeat(32)}`;
const NOW = 1_767_225_600_000;

const enclaveProfile = defineTextType({
  id: 'enclave-profile',
  tier: 'showcase',
  delivery: 'long',
  maxLength: 2_000,
  facts: z.strictObject({
    name: z.string().min(1),
    population: z.number().int().min(0),
    spacefaring: z.boolean(),
  }),
});

const eventLine = defineTextType({
  id: 'event',
  tier: 'event',
  delivery: 'short',
  maxLength: 200,
  facts: z.strictObject({ kind: z.string() }),
});

describe('text types', () => {
  it('validate their facts with their schemas', () => {
    expect(checkFacts(enclaveProfile, { name: 'Veyr', population: 9, spacefaring: true })).toEqual({
      ok: true,
      facts: { name: 'Veyr', population: 9, spacefaring: true },
    });
    const bad = checkFacts(enclaveProfile, { name: '', population: -1 });
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.issues).toEqual([
      expect.stringMatching(/^name: /),
      expect.stringMatching(/^population: /),
      expect.stringMatching(/^spacefaring: /),
    ]);
    expect(
      checkFacts(enclaveProfile, { name: 'Veyr', population: 9, spacefaring: true, extra: 1 }).ok,
    ).toBe(false);
  });

  it('have a tier in fallback order: event text first, showcase last (0083 65d)', () => {
    expect(TEXT_TIERS).toEqual(['event', 'description', 'showcase']);
  });

  it('refuse invalid definitions', () => {
    const base = {
      id: 'x',
      tier: 'event',
      delivery: 'short',
      maxLength: 10,
      facts: z.object({}),
    } as const;
    expect(() => defineTextType({ ...base, id: 'Enclave Profile' })).toThrow(/lowercase/);
    expect(() => defineTextType({ ...base, maxLength: 0 })).toThrow(/maxLength/);
    expect(() => defineTextType({ ...base, maxLength: 1.5 })).toThrow(/maxLength/);
    expect(() => defineTextType({ ...base, tier: 'epic' as 'event' })).toThrow(/tier/);
    expect(() => defineTextType({ ...base, delivery: 'medium' as 'short' })).toThrow(/delivery/);
  });

  it('register once each and are found by ID', () => {
    const registry = defineTextTypeRegistry([enclaveProfile, eventLine]);
    expect(registry.get('enclave-profile')).toBe(enclaveProfile);
    expect(registry.get('nope')).toBeUndefined();
    expect(registry.types.map((t) => t.id)).toEqual(['enclave-profile', 'event']);
    expect(() => defineTextTypeRegistry([eventLine, eventLine])).toThrow(/twice/);
  });
});

describe('text slots', () => {
  it('are the galaxy, text type and subject: nothing about the viewer', () => {
    expect(Object.keys(TextSlotKeySchema.shape).sort()).toEqual([
      'galaxyId',
      'subjectId',
      'textType',
    ]);
    const slot = textSlot('enclave-profile', 'enclave-3');
    // Any Commander building the slot for the same subject gets the same key.
    expect(textSlot('enclave-profile', 'enclave-3')).toEqual(slot);
    expect(textSlotId(slot)).toBe('enclave-profile:enclave-3');
  });

  it('round-trip through their string IDs', () => {
    for (const subjectId of ['enclave-3', 's-0.sys-12.b-2', 'Commander_A', '7']) {
      const slot = textSlot('species-description', subjectId);
      expect(parseTextSlotId(textSlotId(slot))).toEqual(slot);
    }
  });

  it('reject malformed IDs', () => {
    for (const bad of [
      '',
      'enclave-profile',
      'enclave-profile:',
      ':x',
      'Bad:x',
      'a:b:c',
      'a:b/c',
      `a:${'x'.repeat(129)}`,
    ]) {
      expect(parseTextSlotId(bad)).toBeNull();
    }
    expect(() => textSlot('enclave-profile', 'has space')).toThrow();
    expect(() => textSlot('Enclave', 'x')).toThrow();
  });
});

describe('text records', () => {
  const base = {
    schemaVersion: 1,
    generatorVersion: 1,
    galaxyId: GALAXY,
    slot: 'enclave-profile:enclave-3',
    templateVersion: 1,
    createdAt: NOW,
    firstReadAt: NOW,
  };
  const waiting = {
    ...base,
    status: 'waiting-for-ai',
    model: 'claude-opus-5-5',
    promptVersion: 1,
    requestedAt: NOW,
  };
  const written = {
    ...waiting,
    status: 'ai',
    writtenAt: NOW + 1,
    text: 'The Veyr keep their own counsel.',
  };

  it('validate in each status', () => {
    for (const record of [
      { ...base, status: 'template' },
      { ...base, status: 'template', firstReadAt: null },
      waiting,
      written,
    ]) {
      expect(TextRecordSchema.safeParse(record).success).toBe(true);
    }
  });

  it('never hold template text', () => {
    // Only AI text is stored (0093): a template-status record has no text field at all.
    expect(
      TextRecordSchema.safeParse({ ...base, status: 'template', text: 'A template line.' }).success,
    ).toBe(false);
    expect(TextRecordSchema.safeParse({ ...waiting, text: 'Not yet.' }).success).toBe(false);
  });

  it('need the AI details that match their status', () => {
    const noText = withoutKey(written, 'text');
    expect(TextRecordSchema.safeParse(noText).success).toBe(false);
    const noModel = withoutKey(waiting, 'model');
    expect(TextRecordSchema.safeParse(noModel).success).toBe(false);
    expect(TextRecordSchema.safeParse({ ...written, text: '' }).success).toBe(false);
    expect(TextRecordSchema.safeParse({ ...written, model: 'Claude Opus' }).success).toBe(false);
    expect(TextRecordSchema.safeParse({ ...base, status: 'pending' }).success).toBe(false);
  });

  it('are a stored document type with a valid migration chain', () => {
    expect(DOCUMENT_TYPES).toContain(TEXT_DOCUMENT);
    expect(checkMigrationChain(TEXT_DOCUMENT)).toEqual([]);
    expect(migrate(TEXT_DOCUMENT, written)).toEqual({ ok: true, fromVersion: 1, value: written });
  });
});

describe('text requests and inline texts', () => {
  const state = createGalaxyState(rootSeed('inline-texts'), CURRENT_GENERATOR_VERSION, NOW);

  it('build a request for a text type and subject', () => {
    expect(textRequest(eventLine, 'subject-1', { kind: 'arrival' })).toEqual({
      slot: { textType: 'event', subjectId: 'subject-1' },
      type: eventLine,
      facts: { kind: 'arrival' },
    });
  });

  it('combine sources in order, for the Commander and time asked', () => {
    const inline = defineInlineTexts([
      (_state, commanderId) => [textRequest(eventLine, commanderId, { kind: 'first' })],
      (_state, commanderId, now) => [
        textRequest(eventLine, `${commanderId}-${now}`, { kind: 'second' }),
      ],
    ]);
    expect(inline(state, 'cmdr', NOW).map((request) => textSlotId(request.slot))).toEqual([
      'event:cmdr',
      `event:cmdr-${NOW}`,
    ]);
  });

  it('refuse long text: it is fetched on open, never inline', () => {
    const inline = defineInlineTexts([
      () => [textRequest(enclaveProfile, 'e1', { name: 'E', population: 1, spacefaring: false })],
    ]);
    expect(() => inline(state, 'cmdr', NOW)).toThrow(/long text/);
  });

  it('carry the galaxy name in the game rules (AR-0075)', () => {
    for (const dev of [false, true]) {
      const requests = gameRules({ dev }).inlineTexts(state, 'cmdr', NOW);
      expect(requests.map((r) => textSlotId(r.slot))).toEqual(['galaxy-name:galaxy']);
    }
  });
});
