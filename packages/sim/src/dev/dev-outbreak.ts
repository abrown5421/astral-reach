// Dev outbreaks (AR-0172): `grant-dev-outbreak` starts an outbreak among a Commander's crew, as if
// they'd been exposed, so the medical bay and the pathogen puzzle can be tried without waiting on a
// seeded exposure (whose roll depends on the time it's loaded). It names a pathogen, or takes the
// galaxy's first that can come by the source. Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';
import { ExposureSourceSchema } from '../survival/outbreaks-schema.js';
import { outbreaksOf, startOutbreak } from '../survival/outbreaks.js';
import { spreadsBy } from '../survival/pathogen-traits.js';
import { galaxyPathogens } from '../survival/pathogens.js';

export const DEV_OUTBREAK_STARTED_EVENT = 'dev-outbreak-started';

/** Starts an outbreak of a pathogen among a Commander's crew. */
export const grantDevOutbreak = defineAction(
  'grant-dev-outbreak',
  {
    commanderId: CommanderIdSchema,
    source: ExposureSourceSchema,
    pathogenId: z.string().min(1).optional(),
  },
  (state, { commanderId, source, pathogenId }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const pathogens = galaxyPathogens(state);
    const pathogen =
      pathogenId === undefined
        ? pathogens.find((p) => spreadsBy(state, p, source))
        : pathogens.find((p) => p.id === pathogenId);
    if (pathogen === undefined) {
      return reject('NOT_FOUND', `No pathogen ${pathogenId ?? `spreads by ${source}`} here.`);
    }
    if (outbreaksOf(state, commanderId).list.some((o) => o.pathogenId === pathogen.id)) {
      return reject('CONFLICT', `${pathogen.id} is raging among the crew already.`);
    }
    const started = startOutbreak(state, commanderId, pathogen, source, now);
    return {
      state: started.state,
      events: [
        ...started.events.map((e) => ({ ...e, commanderId })),
        {
          kind: DEV_OUTBREAK_STARTED_EVENT,
          commanderId,
          data: { pathogenId: pathogen.id, source },
        },
      ],
    };
  },
);
