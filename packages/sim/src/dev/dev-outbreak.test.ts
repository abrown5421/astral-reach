// Dev outbreaks (AR-0172).

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { outbreaksOf } from '../survival/outbreaks.js';
import { spreadsBy } from '../survival/pathogen-traits.js';
import { galaxyPathogens } from '../survival/pathogens.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { DEV_ACTIONS, DEV_OUTBREAK_STARTED_EVENT } from './index.js';

const grant = (state: GalaxyState, payload: Record<string, unknown>) =>
  applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-outbreak', commanderId: 'a', source: 'hunting', ...payload },
    { now: T0 + 1 },
  );

describe('grant-dev-outbreak (AR-0172)', () => {
  it('starts an outbreak of the first pathogen that can come by the source, unidentified', () => {
    const state = departmentsGalaxy('dev-outbreak');
    const done = grant(state, {});
    if (!done.ok) throw new Error(done.rejection.message);
    const expected = galaxyPathogens(state).find((p) => spreadsBy(state, p, 'hunting'));
    const [outbreak] = outbreaksOf(done.state, 'a').list;
    expect(outbreak).toMatchObject({
      pathogenId: expected?.id,
      source: 'hunting',
      lab: { results: {}, ruledOut: [], identified: false },
    });
    expect(done.events.map((e) => e.kind)).toEqual(
      expect.arrayContaining(['outbreak-started', DEV_OUTBREAK_STARTED_EVENT]),
    );
  });

  it('takes a named pathogen, once, and only for a Commander in the galaxy', () => {
    const state = departmentsGalaxy('dev-outbreak-named');
    const pathogenId = galaxyPathogens(state)[4]?.id;
    const done = grant(state, { pathogenId });
    if (!done.ok) throw new Error(done.rejection.message);
    expect(outbreaksOf(done.state, 'a').list[0]?.pathogenId).toBe(pathogenId);
    const twice = grant(done.state, { pathogenId });
    expect(twice.ok || twice.rejection.code).toBe('CONFLICT');
    const nobody = grant(state, { commanderId: 'z' });
    expect(nobody.ok || nobody.rejection.code).toBe('NOT_FOUND');
    const unknown = grant(state, { pathogenId: 'pathogen-999' });
    expect(unknown.ok || unknown.rejection.code).toBe('NOT_FOUND');
  });
});
