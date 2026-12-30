// The text service against a real database (AR-0066): without AI every text is its template; a
// stored AI record wins; first reads are recorded once for inline (view) and long (fetched) text;
// and the AI writer hook never blocks a response, even when it throws.

import {
  CommandResponseSchema,
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  CURRENT_TEMPLATE_VERSION,
  DEV_COMMANDER_HEADER,
  defineInlineTexts,
  defineTemplateVersions,
  defineTextType,
  devSample,
  devSampleFacts,
  ErrorResponseSchema,
  gameRules,
  headBio,
  headBioFacts,
  placeCommanders,
  renderTemplate,
  rootSeed,
  TEMPLATE_SOURCES,
  TEMPLATES,
  textRequest,
  TextResponseSchema,
  textSeed,
  textSlot,
  textSlotId,
  ViewResponseSchema,
  type GalaxyState,
  type TextRecord,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { TEXTS } from '../stores/texts.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi, type TestApi } from '../testing/harness.js';
import { UNNAMED_COMMANDER } from '../text/long-texts.js';
import type { AiTextCandidate, AiTextWriter } from '../text/ai-writer.js';

const A = 'commander-a';
const B = 'commander-b';
const HOUR = 60 * 60 * 1000;

let counter = 0;
/** A galaxy with Commanders A and B at the test clock's time. */
async function newGalaxy(api: TestApi): Promise<GalaxyState> {
  counter += 1;
  const now = api.clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`texts-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [A]: placedCommander(A, now), [B]: placedCommander(B, now) },
  };
  const created = await api.galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state;
}

const as = (commanderId: string) => ({ [DEV_COMMANDER_HEADER]: commanderId });

function fetchText(api: TestApi, galaxyId: string, slot: string, commanderId = A) {
  return api.request(`/api/galaxies/${galaxyId}/texts/${encodeURIComponent(slot)}`, {
    headers: as(commanderId),
  });
}

async function textOk(response: Response) {
  const body = await response.text();
  expect(response.status, body).toBe(200);
  return TextResponseSchema.parse(JSON.parse(body)).text;
}

async function failure(response: Response, status: number) {
  const body = await response.text();
  expect(response.status, body).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(body)).error;
}

/** The dev sample's template text for a Commander, rendered the way the service should. */
function sampleTemplate(state: GalaxyState, commanderId: string, name: string): string {
  return renderTemplate(
    devSample,
    devSampleFacts(state, commanderId, name),
    textSeed(state.seed, textSlot('dev-sample', commanderId)),
    state.templateVersion,
    TEMPLATES,
  );
}

/** Every stored text record of a galaxy. */
function records(api: TestApi, galaxyId: string): Promise<TextRecord[]> {
  return api.database.collection(TEXTS).find({ galaxyId });
}

/** A writer that records what it was asked, and optionally throws. */
function recordingWriter(behavior: 'ok' | 'throw' = 'ok') {
  const calls: (readonly AiTextCandidate[])[] = [];
  const writer: AiTextWriter = {
    consider: async (candidates) => {
      calls.push(candidates);
      if (behavior === 'throw') throw new Error('the AI writer fell over');
    },
  };
  return { writer, calls };
}

describe('long text: GET /api/galaxies/:galaxyId/texts/:slot', () => {
  const api = useTestApi();

  it('resolves to the template without AI, and records the first read once', async () => {
    const galaxy = await newGalaxy(api());
    const slot = textSlotId(textSlot('dev-sample', A));
    const first = await textOk(await fetchText(api(), galaxy.galaxyId, slot));
    expect(first).toEqual({
      slot,
      text: sampleTemplate(galaxy, A, UNNAMED_COMMANDER),
      source: 'template',
      firstReadAt: api().clock.now(),
    });

    api().clock.advance(3 * HOUR);
    const second = await textOk(await fetchText(api(), galaxy.galaxyId, slot));
    expect(second.firstReadAt).toBe(first.firstReadAt);
    expect(second.text).toBe(first.text);

    const stored = await records(api(), galaxy.galaxyId);
    expect(stored).toEqual([
      {
        schemaVersion: 1,
        generatorVersion: galaxy.generatorVersion,
        status: 'template',
        galaxyId: galaxy.galaxyId,
        slot,
        templateVersion: galaxy.templateVersion,
        createdAt: first.firstReadAt,
        firstReadAt: first.firstReadAt,
      },
    ]);
  });

  it('writes from current facts: the owner’s display name and their latest notes', async () => {
    const galaxy = await newGalaxy(api());
    const now = api().clock.now();
    const account: PlayerAccount = {
      schemaVersion: 1,
      accountId: newAccountId(),
      version: 0,
      displayName: 'Iris Kess',
      email: null,
      emailVerified: false,
      identities: {},
      ageCheck: { result: 'adult', checkedAt: now },
      terms: { version: 'test', acceptedAt: now },
      roles: ['player'],
      settings: {},
      status: 'active',
      commanders: [{ galaxyId: galaxy.galaxyId, commanderId: B, joinedAt: now }],
      createdAt: now,
      dev: true,
    };
    const created = await api().accounts.create(account);
    if (!created.ok) throw new Error(created.error.code);
    const note = await api().request(`/api/galaxies/${galaxy.galaxyId}/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...as(B) },
      body: JSON.stringify({ type: 'dev-note', text: 'first light' }),
    });
    expect(note.status).toBe(200);

    const loaded = await api().galaxies.load(galaxy.galaxyId);
    if (!loaded.ok) throw new Error(loaded.error.code);
    // Any Commander in the galaxy may open it; A reads B's.
    const text = await textOk(await fetchText(api(), galaxy.galaxyId, `dev-sample:${B}`, A));
    expect(text.text).toBe(sampleTemplate(loaded.state, B, 'Iris Kess'));
    expect(text.text).toContain('Iris Kess');
    expect(text.text).toContain('“first light”');
  });

  it('answers with stored AI text, and records its first read', async () => {
    const galaxy = await newGalaxy(api());
    const slot = textSlotId(textSlot('dev-sample', A));
    const written = api().clock.now() - HOUR;
    await api()
      .database.collection(TEXTS)
      .insertOne({
        schemaVersion: 1,
        generatorVersion: galaxy.generatorVersion,
        status: 'ai',
        galaxyId: galaxy.galaxyId,
        slot,
        templateVersion: galaxy.templateVersion,
        createdAt: written - HOUR,
        firstReadAt: null,
        model: 'claude-opus-5-5',
        promptVersion: 1,
        requestedAt: written - HOUR,
        writtenAt: written,
        text: 'The AI wrote this sample.',
      });

    const text = await textOk(await fetchText(api(), galaxy.galaxyId, slot));
    expect(text).toEqual({
      slot,
      text: 'The AI wrote this sample.',
      source: 'ai',
      firstReadAt: api().clock.now(),
    });
    api().clock.advance(HOUR);
    expect((await textOk(await fetchText(api(), galaxy.galaxyId, slot))).firstReadAt).toBe(
      text.firstReadAt,
    );
    const [stored] = await records(api(), galaxy.galaxyId);
    expect(stored).toMatchObject({ status: 'ai', firstReadAt: text.firstReadAt });
  });

  it('records one first read when two requests open a text at once', async () => {
    const galaxy = await newGalaxy(api());
    const slot = `dev-sample:${A}`;
    const both = await Promise.all([
      fetchText(api(), galaxy.galaxyId, slot).then(textOk),
      fetchText(api(), galaxy.galaxyId, slot, B).then(textOk),
    ]);
    expect(both[0].text).toBe(both[1].text);
    expect(await records(api(), galaxy.galaxyId)).toHaveLength(1);
  });

  it('refuses slots that are malformed, unknown, or about no one', async () => {
    const galaxy = await newGalaxy(api());
    expect((await failure(await fetchText(api(), galaxy.galaxyId, 'no-colon'), 400)).code).toBe(
      'VALIDATION',
    );
    expect(
      (await failure(await fetchText(api(), galaxy.galaxyId, 'no-such-type:x'), 404)).code,
    ).toBe('NOT_FOUND');
    expect(
      (await failure(await fetchText(api(), galaxy.galaxyId, 'dev-sample:nobody'), 404)).code,
    ).toBe('NOT_FOUND');
    expect(
      (await failure(await fetchText(api(), galaxy.galaxyId, `dev-sample:${A}`, 'stranger'), 403))
        .code,
    ).toBe('NOT_ALLOWED');
    expect(await records(api(), galaxy.galaxyId)).toEqual([]);
  });

  it('opens a Department Head’s bio by their head ID (AR-0106), and no one else’s', async () => {
    counter += 1;
    const now = api().clock.now();
    const placed = placeCommanders(
      createGalaxyState(rootSeed(`texts-${counter}`), CURRENT_GENERATOR_VERSION, now),
      [A],
      now,
    );
    const created = await api().galaxies.create(placed);
    if (!created.ok) throw new Error(created.error.code);
    const galaxy = created.state;
    const head = galaxy.departments[A]?.science.head;
    if (!head) throw new Error('no head');
    const facts = headBioFacts(galaxy, head.id);
    if (!facts) throw new Error('no facts');
    const slot = textSlotId(textSlot('head-bio', head.id));
    const bio = await textOk(await fetchText(api(), galaxy.galaxyId, slot));
    expect(bio.text).toBe(
      renderTemplate(
        headBio,
        facts,
        textSeed(galaxy.seed, textSlot('head-bio', head.id)),
        galaxy.templateVersion,
        TEMPLATES,
      ),
    );
    expect(bio.text).toContain('Science');
    expect(bio.source).toBe('template');
    expect(
      (await failure(await fetchText(api(), galaxy.galaxyId, 'head-bio:head-99999'), 404)).code,
    ).toBe('NOT_FOUND');
  });
});

describe('long text without dev tools', () => {
  const api = useTestApi({ settings: { devTools: false } });

  it('has no dev sample to open', async () => {
    const galaxy = await newGalaxy(api());
    const now = api().clock.now();
    const account: PlayerAccount = {
      schemaVersion: 1,
      accountId: newAccountId(),
      version: 0,
      displayName: 'Vale',
      email: null,
      emailVerified: false,
      identities: {},
      ageCheck: { result: 'adult', checkedAt: now },
      terms: { version: 'test', acceptedAt: now },
      roles: ['player'],
      settings: {},
      status: 'active',
      commanders: [{ galaxyId: galaxy.galaxyId, commanderId: A, joinedAt: now }],
      createdAt: now,
    };
    const created = await api().accounts.create(account);
    if (!created.ok) throw new Error(created.error.code);
    const { token } = await api().tokens.issue(account.accountId, account.roles);
    const response = await api().request(`/api/galaxies/${galaxy.galaxyId}/texts/dev-sample:${A}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect((await failure(response, 404)).code).toBe('NOT_FOUND');
  });
});

// A short text type for the inline path: one line per Commander, in every view.
const rollCall = defineTextType({
  id: 'test-roll-call',
  tier: 'event',
  delivery: 'short',
  maxLength: 200,
  facts: z.strictObject({ commanderCount: z.number().int().min(1) }),
  examples: [{ commanderCount: 1 }],
});
const templates = defineTemplateVersions({
  ...TEMPLATE_SOURCES,
  1: {
    ...TEMPLATE_SOURCES[1],
    'test-roll-call':
      '{#pick}Roll call: {commanderCount|count:Commander:Commanders}.{#or}{commanderCount|count:Commander:Commanders} answered.{/pick}',
  },
});
const rules = {
  ...gameRules({ dev: true }),
  inlineTexts: defineInlineTexts([
    (state: GalaxyState, commanderId: string) => [
      textRequest(rollCall, commanderId, {
        commanderCount: Object.keys(state.commanders).length,
      }),
    ],
  ]),
};
const rollCallText = (state: GalaxyState, commanderId: string) =>
  renderTemplate(
    rollCall,
    { commanderCount: Object.keys(state.commanders).length },
    textSeed(state.seed, textSlot(rollCall.id, commanderId)),
    state.templateVersion,
    templates,
  );

describe('inline text in views and command answers', () => {
  const api = useTestApi({ rules, templates });

  it('resolves a view’s short text with it and records the first read once', async () => {
    const galaxy = await newGalaxy(api());
    const slot = textSlotId(textSlot(rollCall.id, A));
    const read = async () => {
      const response = await api().request(`/api/galaxies/${galaxy.galaxyId}/view`, {
        headers: as(A),
      });
      expect(response.status).toBe(200);
      return ViewResponseSchema.parse(await response.json()).view;
    };

    const first = await read();
    expect(first.texts).toEqual({
      [slot]: { text: rollCallText(galaxy, A), source: 'template' },
    });
    const firstReadAt = api().clock.now();
    api().clock.advance(HOUR);
    await read();

    const command = await api().request(`/api/galaxies/${galaxy.galaxyId}/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...as(A) },
      body: JSON.stringify({ type: 'dev-note', text: 'hello' }),
    });
    expect(command.status).toBe(200);
    const answer = CommandResponseSchema.parse(await command.json());
    expect(answer.view.texts[slot]).toEqual(first.texts[slot]);

    const stored = await records(api(), galaxy.galaxyId);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ slot, status: 'template', firstReadAt });
  });

  it('keeps each Commander’s inline text in their own slot', async () => {
    const galaxy = await newGalaxy(api());
    for (const commanderId of [A, B]) {
      const response = await api().request(`/api/galaxies/${galaxy.galaxyId}/view`, {
        headers: as(commanderId),
      });
      const { view } = ViewResponseSchema.parse(await response.json());
      expect(Object.keys(view.texts)).toEqual([`${rollCall.id}:${commanderId}`]);
    }
    expect(await records(api(), galaxy.galaxyId)).toHaveLength(2);
  });
});

describe('a text type added after the galaxy’s template version (0116)', () => {
  // The real versions don't have the roll call; the version after the current one adds it.
  const later = defineTemplateVersions({
    ...TEMPLATE_SOURCES,
    [CURRENT_TEMPLATE_VERSION + 1]: {
      'test-roll-call': '{commanderCount|count:Commander:Commanders} on the roll.',
    },
  });
  const api = useTestApi({ rules, templates: later });

  it('renders in a galaxy pinned to an older version, from the version that introduced it', async () => {
    const galaxy = await newGalaxy(api());
    expect(galaxy.templateVersion).toBe(CURRENT_TEMPLATE_VERSION);
    const response = await api().request(`/api/galaxies/${galaxy.galaxyId}/view`, {
      headers: as(A),
    });
    expect(response.status, await response.clone().text()).toBe(200);
    const { view } = ViewResponseSchema.parse(await response.json());
    expect(view.texts[`${rollCall.id}:${A}`]).toEqual({
      text: '2 Commanders on the roll.',
      source: 'template',
    });
  });
});

describe('the AI writer hook', () => {
  describe('with AI on', () => {
    const recorded = recordingWriter();
    const api = useTestApi({ settings: { aiText: true }, aiWriter: recorded.writer });

    it('is offered every text that is not AI-written yet, with its facts and template', async () => {
      const galaxy = await newGalaxy(api());
      const slot = `dev-sample:${A}`;
      const text = await textOk(await fetchText(api(), galaxy.galaxyId, slot));
      expect(recorded.calls).toHaveLength(1);
      expect(recorded.calls[0]).toEqual([
        {
          galaxyId: galaxy.galaxyId,
          slot,
          type: devSample,
          facts: devSampleFacts(galaxy, A, UNNAMED_COMMANDER),
          record: null,
          templateText: text.text,
        },
      ]);
      await textOk(await fetchText(api(), galaxy.galaxyId, slot));
      expect(recorded.calls[1]?.[0]?.record).toMatchObject({ status: 'template', slot });
    });

    it('is not offered AI-written text', async () => {
      const galaxy = await newGalaxy(api());
      const slot = `dev-sample:${B}`;
      const now = api().clock.now();
      await api().database.collection(TEXTS).insertOne({
        schemaVersion: 1,
        generatorVersion: galaxy.generatorVersion,
        status: 'ai',
        galaxyId: galaxy.galaxyId,
        slot,
        templateVersion: galaxy.templateVersion,
        createdAt: now,
        firstReadAt: now,
        model: 'claude-opus-5-5',
        promptVersion: 1,
        requestedAt: now,
        writtenAt: now,
        text: 'Written by AI.',
      });
      const before = recorded.calls.length;
      expect((await textOk(await fetchText(api(), galaxy.galaxyId, slot))).source).toBe('ai');
      expect(recorded.calls).toHaveLength(before);
    });
  });

  describe('when it throws', () => {
    const failing = recordingWriter('throw');
    const api = useTestApi({ settings: { aiText: true }, aiWriter: failing.writer });

    it('still answers with the template, and logs the failure', async () => {
      const galaxy = await newGalaxy(api());
      const text = await textOk(await fetchText(api(), galaxy.galaxyId, `dev-sample:${A}`));
      expect(failing.calls).toHaveLength(1);
      expect(text).toMatchObject({
        source: 'template',
        text: sampleTemplate(galaxy, A, UNNAMED_COMMANDER),
      });
      expect(await records(api(), galaxy.galaxyId)).toHaveLength(1);
      expect(
        api().logger.entries.some(
          (entry) =>
            entry.level === 'warn' && entry.msg === 'AI writer hook failed; showing templates',
        ),
      ).toBe(true);
    });
  });

  describe('with AI off (local and test by default)', () => {
    const unused = recordingWriter();
    const api = useTestApi({ aiWriter: unused.writer });

    it('is never called', async () => {
      const galaxy = await newGalaxy(api());
      await textOk(await fetchText(api(), galaxy.galaxyId, `dev-sample:${A}`));
      expect(unused.calls).toEqual([]);
    });
  });
});
