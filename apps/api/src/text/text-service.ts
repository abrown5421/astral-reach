// The text service (AR-0066; 0035, 0093): the one place the API resolves text. A text is its
// stored AI text when there is one; otherwise its template, rendered with the galaxy's pinned
// template version and the subject's seed. Resolving records the first read (0093): short text the
// first time a view includes it, long text on its first fetch.
//
//   one query for every slot → AI text or template → batched first-read writes → AI writer hook
//
// Nothing is kept between requests (architecture rule 4): every resolve reads the records it needs
// and writes what changed. Template text is never stored (architecture rule 6).

import {
  checkFacts,
  renderTemplate,
  TEMPLATES,
  textSeed,
  textSlotId,
  type GalaxyState,
  type TemplateVersions,
  type TextRecord,
  type TextRequest,
  type TextSlotId,
  type TextSource,
} from '@astral-reach/sim';
import type { Logger } from '../logging/logger.js';
import type { TextStore } from '../stores/texts.js';
import { NO_AI_WRITER, type AiTextCandidate, type AiTextWriter } from './ai-writer.js';

export interface ResolvedText {
  readonly slot: TextSlotId;
  readonly text: string;
  readonly source: TextSource;
  /** When the text was first read: now, if this resolve was the first. */
  readonly firstReadAt: number;
}

export interface TextService {
  /**
   * Resolves texts for display at server time `now` and records their first reads. Answers in
   * request order; a slot requested twice resolves once.
   */
  resolve(
    state: GalaxyState,
    requests: readonly TextRequest[],
    now: number,
    logger: Logger,
  ): Promise<ResolvedText[]>;
}

export interface TextServiceDeps {
  readonly texts: TextStore;
  /** The AI writer hook; does nothing by default (and whenever AI is off). */
  readonly writer?: AiTextWriter;
  /** The template versions; the registered ones by default (tests pass their own). */
  readonly templates?: TemplateVersions;
}

export function createTextService(deps: TextServiceDeps): TextService {
  const { texts, writer = NO_AI_WRITER, templates = TEMPLATES } = deps;

  return {
    async resolve(state, requests, now, logger) {
      const unique = new Map<TextSlotId, TextRequest>();
      for (const request of requests) unique.set(textSlotId(request.slot), request);
      if (unique.size === 0) return [];

      const records = await texts.findMany(state.galaxyId, [...unique.keys()]);
      const resolved = new Map<TextSlotId, ResolvedText>();
      const inserts: TextRecord[] = [];
      const unread: TextSlotId[] = [];
      const candidates: AiTextCandidate[] = [];

      for (const [slot, request] of unique) {
        const record = records.get(slot) ?? null;
        if (record === null) inserts.push(firstReadRecord(state, slot, now));
        else if (record.firstReadAt === null) unread.push(slot);
        const firstReadAt = record?.firstReadAt ?? now;

        if (record?.status === 'ai') {
          resolved.set(slot, { slot, text: record.text, source: 'ai', firstReadAt });
          continue;
        }
        const text = renderTemplate(
          request.type,
          request.facts,
          textSeed(state.seed, request.slot),
          state.templateVersion,
          templates,
        );
        resolved.set(slot, { slot, text, source: 'template', firstReadAt });
        const checked = checkFacts(request.type, request.facts);
        candidates.push({
          galaxyId: state.galaxyId,
          slot,
          type: request.type,
          facts: checked.ok ? checked.facts : request.facts,
          record,
          templateText: text,
        });
      }

      if (inserts.length > 0 || unread.length > 0) {
        await texts.recordFirstReads(state.galaxyId, { inserts, unread }, now);
      }
      if (candidates.length > 0) {
        try {
          await writer.consider(candidates, now);
        } catch (error) {
          // A failing hook never blocks a response: the template stands (AR-0066).
          logger.warn('AI writer hook failed; showing templates', {
            galaxyId: state.galaxyId,
            slots: candidates.map((candidate) => candidate.slot),
            error,
          });
        }
      }

      return requests.map((request) => {
        const text = resolved.get(textSlotId(request.slot));
        if (text === undefined) throw new Error('every requested slot resolves');
        return text;
      });
    },
  };
}

/** The record a slot gets when it's first read as template text. */
function firstReadRecord(state: GalaxyState, slot: TextSlotId, now: number): TextRecord {
  return {
    schemaVersion: 1,
    generatorVersion: state.generatorVersion,
    status: 'template',
    galaxyId: state.galaxyId,
    slot,
    templateVersion: state.templateVersion,
    createdAt: now,
    firstReadAt: now,
  };
}
