// The game rules the API runs (AR-0020). They are composed in packages/sim (`gameRules`, AR-0042)
// so the scenario runner builds state with exactly the rules the API plays by.
//
// The dev system is registered only with dev tools on (local and test, 0051): staging and
// production never accept a dev command.

import { gameRules, type GameRules } from '@astral-reach/sim';

export type { GameRules };

/** The rules the API plays by. With dev tools on (`settings.devTools`), the dev commands too. */
export function gameRulesFor(dev: boolean): GameRules {
  return gameRules({ dev });
}
