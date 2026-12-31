import { describe, expect, it } from 'vitest';
import { eventCues, eventText, readoutLines, type DescribeEvent } from './event-text';

const event = (kind: string, data: unknown = {}) => ({
  kind,
  data,
  at: 1,
  gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
  commanderId: null,
});

describe('event sounds', () => {
  it('names a cue, or silence, for every existing kind; unknown kinds are silent', () => {
    expect(eventCues(['dev-note-added', 'dev-timer-scheduled'].map((k) => event(k)))).toEqual([
      null,
      null,
    ]);
    expect(eventText(event('dev-timer-fired', { label: 'Calibration' })).cue).toBe(
      'notify-timer-complete',
    );
    expect(eventText(event('commander-ownerless')).cue).toBe('notify-warning');
    expect(eventText(event('neglect-decay')).cue).toBe('notify-warning');
    expect(eventText(event('survey-complete')).cue).toBeNull();
  });

  it('makes the cue required, so a new kind without one fails typecheck', () => {
    // @ts-expect-error A kind must name its cue (a CueId, or null for silent).
    const missing: DescribeEvent = () => ({ text: 'Survey complete', tone: 'info' });
    // @ts-expect-error The cue must be a cue in the catalog.
    const unknown: DescribeEvent = () => ({ text: 'Survey complete', tone: 'info', cue: 'beep' });
    const silent: DescribeEvent = () => ({ text: 'Survey complete', tone: 'info', cue: null });
    expect([missing, unknown, silent]).toHaveLength(3);
  });
});

describe('favor events (AR-0118)', () => {
  it('names the holder and the tier, warns going down and cheers going up', () => {
    expect(
      eventText(
        event('favor-tier-changed', {
          holderId: 'crew',
          holderKind: 'internal-faction',
          from: 'friendly',
          to: 'neutral',
        }),
      ),
    ).toEqual({
      text: 'Favor with the Crew fell to Neutral.',
      tone: 'warning',
      cue: 'diplomacy-favor-down',
    });
    expect(
      eventText(
        event('favor-tier-changed', {
          holderId: 'ari',
          holderKind: 'ari',
          from: 'allied',
          to: 'loved',
        }),
      ),
    ).toEqual({
      text: 'Favor with A.R.I. rose to Loved.',
      tone: 'success',
      cue: 'diplomacy-favor-up',
    });
    expect(
      eventText(event('combined-favor-tier-changed', { from: 'friendly', to: 'neutral' })).text,
    ).toBe('Your people’s favor fell to Neutral.');
  });

  it('warns at each collapse stage, and at the Final Warning and the fall', () => {
    expect(eventText(event('collapse-stage-changed', { from: null, to: 'unrest' }))).toMatchObject({
      tone: 'warning',
    });
    expect(eventText(event('collapse-stage-changed', { to: 'rebellion' })).text).toContain(
      'Rebellion',
    );
    expect(eventText(event('collapse-stage-changed', { to: 'crisis' })).text).toContain(
      'Collapse Crisis',
    );
    expect(eventText(event('collapse-stage-changed', { to: null })).tone).toBe('success');
    expect(eventText(event('final-warning', {}))).toMatchObject({
      tone: 'danger',
      cue: 'notify-critical',
    });
    expect(eventText(event('collapse-crisis-extended', {})).text).toContain('goes on');
    expect(eventText(event('collapse-crisis-closed', {})).tone).toBe('success');
    expect(eventText(event('civilization-fallen', {})).text).toContain('overthrown');
  });

  it('reports each recovery action', () => {
    expect(eventText(event('concessions-granted', { holderId: 'guilds' })).text).toContain(
      'autonomy',
    );
    expect(eventText(event('amnesty-granted', { pardoned: ['crew'] })).text).toContain('pardoned');
    expect(eventText(event('relief-sent', { amount: 40 })).text).toContain('40');
    expect(eventText(event('commander-abdicated', {}))).toMatchObject({ cue: 'notify-critical' });
  });

  it('tells of Breakaways and the Successor State', () => {
    expect(eventText(event('breakaway-formed', {})).text).toContain('broke away');
    expect(eventText(event('breakaway-ended', { by: 'conquest' })).text).toContain('by force');
    expect(eventText(event('breakaway-ended', { by: 'reintegration' })).text).toContain('treaty');
    expect(eventText(event('successor-state-formed', {})).text).toContain('Successor State');
    expect(eventText(event('command-retired', { heir: 'remembrance' })).text).toContain(
      'The Remembrance inherited',
    );
  });

  it('notes favor held back while away', () => {
    expect(eventText(event('favor-held-back', { holders: ['crew'] }))).toMatchObject({
      tone: 'info',
      cue: null,
    });
  });

  it('tells the underground’s story, and a conquered people’s integration', () => {
    expect(eventText(event('underground-formed', {})).text).toContain('gone underground');
    expect(eventText(event('underground-purged', {}))).toMatchObject({
      tone: 'danger',
      cue: 'notify-critical',
    });
    expect(eventText(event('underground-won-over', {})).tone).toBe('success');
    expect(eventText(event('underground-suppressed', {})).cue).toBeNull();
    expect(eventText(event('conquered-integrated', { holderId: 'conquered-1' })).text).toBe(
      'A conquered people has joined your civilization as one of your own.',
    );
  });

  it('marks an Atrocity, and two for a species', () => {
    expect(eventText(event('atrocity-committed', { kind: 'purge', count: 1 }))).toMatchObject({
      text: 'You committed an Atrocity. Everyone who learns of it will remember.',
      tone: 'danger',
      cue: 'notify-critical',
    });
    expect(eventText(event('atrocity-committed', { count: 2 })).text).toBe(
      'You committed two Atrocities. Everyone who learns of them will remember.',
    );
  });

  it('names a Hated faction’s severe event', () => {
    expect(
      eventText(event('faction-severe-event', { holderId: 'guilds', severe: 'strike' })),
    ).toMatchObject({
      text: 'The Guilds have gone on strike.',
      tone: 'danger',
      cue: 'notify-warning',
    });
    expect(
      eventText(event('faction-severe-event', { holderId: 'conquered-1', severe: 'uprising' }))
        .text,
    ).toBe('A conquered people rose up against your rule.');
  });

  it('announces a new faction', () => {
    expect(eventText(event('faction-emerged', { holderId: 'academy' }))).toMatchObject({
      text: 'A new faction formed among your people: the Academy.',
      cue: 'notify-general',
    });
    expect(eventText(event('faction-emerged', { holderId: 'conquered-2' })).text).toBe(
      'A new faction formed among your people: a conquered people.',
    );
  });
});

describe('hunting readouts (AR-0171)', () => {
  it('says what a hunt took and what Science learned about a species', () => {
    expect(
      readoutLines({ kills: 3, foodKg: 1500.4, harvestKg: 300, poisoned: 2, wounded: 1 }),
    ).toEqual([
      '3 taken: 1500 kg of food, 300 kg of Fauna Harvest.',
      '2 poisoned by the meat.',
      '1 wounded by the prey.',
    ]);
    expect(readoutLines({ nutrition: 62, similarity: 0.62, edible: true, toxic: true })).toEqual([
      'Nutrition 62, but toxic.',
    ]);
    expect(readoutLines({ nutrition: 0, similarity: 0.1, edible: false, toxic: false })).toEqual([
      'Not edible: its chemistry is too far from ours.',
    ]);
  });
});
