// Game date (AR-0051): a point on the galaxy's calendar (0104), from a view or an event.
import type { GameDate } from '@astral-reach/sim';
import { formatGameDate } from './format';

export function GameDateDisplay({ date }: { readonly date: GameDate }) {
  return <time>{formatGameDate(date)}</time>;
}
