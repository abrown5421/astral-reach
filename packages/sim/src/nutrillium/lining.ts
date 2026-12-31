// Containment Lining (AR-0147; 0102 N1, N2): Engineering lines containment with Anchor (NT-6) for
// more capacity, until the lining wears out (Anchor slowly loses strength). A bonus, never needed:
// the vessel's own containment always works, and venting is free.

import { z } from 'zod';
import { taskKind, type TaskKind } from '../departments/index.js';
import type { GameDuration } from '../time/index.js';
import { toRealMs } from '../time/index.js';
import { scheduleTimer } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { ANCHOR_LINING, boostInput, LINE_CONTAINMENT } from './boosts.js';
import { LINING_WORN_TIMER, nutrilliumTimerKinds } from './incidents.js';
import { changeNutrillium } from './store.js';

/** The `line-containment` task kind: an Engineering task that uses NT-6. */
export function lineContainmentKind(): TaskKind {
  return taskKind({
    id: LINE_CONTAINMENT,
    name: 'Containment Lining',
    lead: 'engineering',
    params: z.strictObject({}),
    baseDuration: (): GameDuration => tuning.nutrillium.lining.value.time,
    inputs: () => [boostInput(ANCHOR_LINING)],
    complete: (state, commanderId, _task, { now }) => {
      const capacity = tuning.nutrillium.boosts.value[ANCHOR_LINING].effect;
      const until = now + toRealMs(tuning.nutrillium.lining.value.lifetime);
      let next = changeNutrillium(state, commanderId, now, (n) => ({
        ...n,
        linings: [...n.linings, { capacity, until }],
      }));
      const scheduled = scheduleTimer(
        next,
        {
          kind: LINING_WORN_TIMER,
          duration: tuning.nutrillium.lining.value.lifetime,
          payload: null,
          owner: commanderId,
        },
        now,
        nutrilliumTimerKinds(),
      );
      if (!scheduled.ok) throw new Error(scheduled.error.message);
      next = scheduled.state;
      return { state: next, readouts: { capacity, until } };
    },
  });
}
