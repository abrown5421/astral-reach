// The "while you were away" report against a real database (AR-0098): the read path answers the
// Commander's events since their stored last visit, whoever's request resolved them, and a later
// visit starts the report afresh.

import {
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  MS_PER_DAY,
  placeCommanders,
  ReportPartSchema,
  rootSeed,
  tuning,
  ViewResponseSchema,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { useTestApi } from '../testing/harness.js';

const api = useTestApi();
const A = 'commander-a';
const B = 'commander-b';

let counter = 0;
async function newGalaxy(): Promise<string> {
  counter += 1;
  const now = api().clock.now();
  const state = placeCommanders(
    createGalaxyState(rootSeed(`report-${counter}`), CURRENT_GENERATOR_VERSION, now),
    [A, B],
    now,
  );
  const created = await api().galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state.galaxyId;
}

async function send(galaxyId: string, command: unknown, commanderId = A): Promise<void> {
  const response = await api().request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: commanderId },
    body: JSON.stringify(command),
  });
  expect(response.status, await response.text()).toBe(200);
}

async function report(galaxyId: string, commanderId = A) {
  const { view } = await api().get(`/api/galaxies/${galaxyId}/view`, ViewResponseSchema, {
    headers: { [DEV_COMMANDER_HEADER]: commanderId },
  });
  return ReportPartSchema.parse(view.parts['report']);
}

describe('the "while you were away" report (AR-0098)', () => {
  it('lists what resolved during an absence, then starts afresh after the visit', async () => {
    const galaxyId = await newGalaxy();
    await send(galaxyId, { type: 'dev-schedule', label: 'survey', afterGameHours: 6 });
    const leftAt = api().clock.now();

    api().clock.advance(2 * MS_PER_DAY);
    const first = await report(galaxyId);
    expect(first.since).toBe(leftAt);
    expect(first.events.map((e) => [e.kind, e.data])).toEqual([
      ['dev-timer-fired', { label: 'survey' }],
    ]);
    expect(first.events.every((e) => e.commanderId === A && e.at > leftAt)).toBe(true);

    // The visit was stale, so it was stored: the next read has nothing new to report.
    api().clock.advance(tuning.engine.visitSaveInterval.value);
    expect((await report(galaxyId)).events).toEqual([]);
  });

  it("keeps events another Commander's request resolved", async () => {
    const galaxyId = await newGalaxy();
    await send(galaxyId, { type: 'dev-schedule', label: 'mine', afterGameHours: 6 });
    api().clock.advance(MS_PER_DAY);

    // B reads first: the read resolves A's timer and saves it, with A's event logged.
    expect((await report(galaxyId, B)).events).toEqual([]);
    const loaded = await api().galaxies.load(galaxyId);
    if (!loaded.ok) throw new Error(loaded.error.code);
    expect(loaded.state.timers.some((t) => t.kind.startsWith('dev'))).toBe(false);
    expect(loaded.state.eventLogs[A]?.map((e) => e.kind)).toContain('dev-timer-fired');

    api().clock.advance(MS_PER_DAY);
    expect((await report(galaxyId)).events.map((e) => e.kind)).toEqual(['dev-timer-fired']);
  });

  it("doesn't report a Commander's own command events, or other Commanders' private ones", async () => {
    const galaxyId = await newGalaxy();
    await send(galaxyId, { type: 'dev-note', text: 'mine' });
    await send(galaxyId, { type: 'dev-note', text: 'theirs' }, B);
    api().clock.advance(MS_PER_DAY);
    expect((await report(galaxyId)).events).toEqual([]);
  });
});
