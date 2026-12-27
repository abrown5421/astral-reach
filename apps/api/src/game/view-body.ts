// A Commander's view as the API sends it (AR-0019, AR-0066): the sim's view, plus its inline short
// text resolved by the text service in one batch (which records first reads, 0093). The view and
// command routes and the dev actions all answer with it.

import { viewFor, type CommanderViewBody, type GalaxyState } from '@astral-reach/sim';
import { ApiError } from '../http/errors.js';
import type { Logger } from '../logging/logger.js';
import type { TextService } from '../text/text-service.js';
import type { GameRules } from './rules.js';

export async function commanderViewBody(
  state: GalaxyState,
  commanderId: string,
  now: number,
  rules: GameRules,
  textService: TextService,
  logger: Logger,
): Promise<CommanderViewBody> {
  const view = viewFor(state, commanderId, now, rules.views);
  if (!view.ok) throw new ApiError('INTERNAL', view.error.message);
  const resolved = await textService.resolve(
    state,
    rules.inlineTexts(state, commanderId, now),
    now,
    logger,
  );
  const texts: CommanderViewBody['texts'] = {};
  for (const { slot, text, source } of resolved) texts[slot] = { text, source };
  return { ...(view.view as Omit<CommanderViewBody, 'texts'>), texts };
}
