// The Favor panel (AR-0130; 0079 63h, 0082): every faction with its influence, favor, trend, trouble,
// wants and objections; the log explains each change; collapse stages show as banners and the
// Collapse Crisis with its countdown and Final Warning; recovery actions, the underground and Retire
// Command send their commands, the dangerous ones only after confirming.
import { FavorPartSchema, type FavorPart } from '@astral-reach/sim';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { favorOverview, troubleText, trendText } from './FavorPanel';
import { favorReasonText } from './wants';

const START = 1_767_225_600_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = START + 50 * HOUR;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const holder = (over: Partial<FavorPart['holders'][number]> & { holderId: string }) => ({
  kind: 'internal-faction' as const,
  value: 50,
  tier: 'neutral' as const,
  influence: null,
  setAt: START,
  restPoint: 50,
  trend: 'steady' as const,
  trouble: null,
  ...over,
});

function favor(over: Partial<FavorPart> = {}): FavorPart {
  return FavorPartSchema.parse({
    holders: [
      holder({
        holderId: 'crew',
        value: 30,
        tier: 'unfriendly',
        influence: 60,
        restPoint: 50,
        trend: 'rising',
        trouble: { area: 'task-speed', strength: 0.1, severe: 'mutiny' },
      }),
      holder({ holderId: 'ari-loyalists', value: 62, tier: 'friendly', influence: 40 }),
      holder({
        holderId: 'ari',
        kind: 'ari',
        value: 70,
        tier: 'friendly',
        restPoint: 60,
        trend: 'falling',
      }),
    ],
    combined: { value: 42.8, tier: 'neutral' },
    log: [
      {
        at: START + HOUR,
        holderId: 'crew',
        source: 'deliberate',
        reason: 'grant-amnesty',
        requested: 15,
        applied: 15,
        value: 45,
      },
      {
        at: START + 2 * HOUR,
        holderId: 'crew',
        source: 'ambient',
        reason: 'atrocity-purge',
        requested: -40,
        applied: -15,
        value: 30,
      },
      {
        at: START + 2 * HOUR,
        holderId: 'ari-loyalists',
        source: 'ambient',
        reason: 'atrocity-purge',
        requested: 2,
        applied: 2,
        value: 62,
        via: 'crew',
      },
    ],
    underground: null,
    purgedAt: null,
    collapse: null,
    recovery: [],
    ...over,
  });
}

const CRISIS = {
  stage: 'crisis' as const,
  since: NOW - DAY,
  crisis: { openedAt: NOW - DAY, endsAt: NOW + 2 * DAY, finalWarningAt: NOW + DAY },
};

const RECOVERY: FavorPart['recovery'] = [
  { action: 'concessions', holderId: 'crew', available: true, reason: null, effects: { crew: 15 } },
  {
    action: 'amnesty',
    holderId: null,
    available: true,
    reason: null,
    effects: { crew: 15, guard: -10 },
  },
  {
    action: 'relief',
    holderId: null,
    available: false,
    reason: "Relief can't hand out food yet: there is none to give.",
    effects: { crew: 0.1 },
  },
  { action: 'abdication', holderId: null, available: true, reason: null, effects: { crew: 28.58 } },
];

function view(favorPart: FavorPart, ended: object | null = null) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      favor: favorPart,
      civilizations: { civilizations: [], history: [], ended, fallenAt: null },
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

function setUp(part: FavorPart, ended: object | null = null) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view(part, ended) }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(part, ended), events: [] }),
  });
  renderApp(`/galaxy/${GALAXY_ID}/favor`, signedIn());
  return api;
}

const panelTitled = async (name: string) =>
  (await screen.findByRole('heading', { name })).closest('section') as HTMLElement;

describe('the Favor panel (AR-0130)', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows each faction with influence, favor, trend, trouble, wants and objections', async () => {
    setUp(favor());
    const people = await panelTitled('Your people');
    expect(within(people).getByText('Neutral (42.8)')).toBeDefined();
    const rows = within(people).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      'The Crew60%Unfriendly (30)Rising toward 5010% slower tasks; risks mutinyShip upkeep, fair orders, independence from A.R.I.Supporting A.R.I., reckless losses',
      'The A.R.I. Loyalists40%Friendly (62)SteadyNoneSupporting A.R.I., paying the tithe, following its ordersDefiance, defection',
    ]);
    const others = await panelTitled('Others');
    expect(within(others).getAllByRole('row')[1]?.textContent).toBe(
      'A.R.I.Friendly (70)Falling toward 60',
    );
  });

  it('explains every recent change in the log, newest first', async () => {
    setUp(favor());
    const log = await panelTitled('Favor log');
    const rows = within(log).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining(
        'The A.R.I. Loyalists+262The Purge, an Atrocity: a ripple from the CrewCircumstance',
      ),
      expect.stringContaining('The Crew−15 (capped from −40)30The Purge, an AtrocityCircumstance'),
      expect.stringContaining('The Crew+1545AmnestyYour choice'),
    ]);
  });

  it('warns at each collapse stage', async () => {
    setUp(favor({ collapse: { stage: 'unrest', since: NOW } }));
    expect(await screen.findByText('Unrest')).toBeDefined();
    expect(screen.getByText(/output is lower/)).toBeDefined();
  });

  it('shows the Collapse Crisis with its countdowns and the recovery actions', async () => {
    const user = userEvent.setup();
    const api = setUp(favor({ collapse: CRISIS, recovery: RECOVERY }));
    expect(await screen.findByText('Collapse Crisis')).toBeDefined();
    expect(screen.getByText('Final Warning in')).toBeDefined();
    expect(screen.getByText('Crisis ends in')).toBeDefined();
    const actions = await panelTitled('Recovery actions');
    expect(within(actions).getByText('+15 the Crew, −10 the Guard')).toBeDefined();
    expect(within(actions).getByText(/there is none to give/)).toBeDefined();
    expect(
      (within(actions).getByRole('button', { name: 'Relief' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    await user.click(within(actions).getByRole('button', { name: 'Concessions to the Crew' }));
    await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
    expect(await api.to('POST', COMMANDS)[0]?.json()).toEqual({
      type: 'grant-concessions',
      holderId: 'crew',
    });

    await user.click(within(actions).getByRole('button', { name: 'Abdicate…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Abdicate?' });
    await user.click(within(dialog).getByRole('button', { name: 'Abdicate' }));
    await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(2));
    expect(await api.to('POST', COMMANDS)[1]?.json()).toEqual({ type: 'abdicate', confirm: true });
  });

  it('shows the Final Warning on the last day', async () => {
    setUp(
      favor({
        collapse: { ...CRISIS, crisis: { ...CRISIS.crisis, finalWarningAt: NOW - HOUR } },
      }),
    );
    expect(await screen.findByText('Final Warning')).toBeDefined();
    expect(screen.getByText(/at least|1 real day/)).toBeDefined();
    expect(screen.queryByText('Final Warning in')).toBeNull();
  });

  it('retires only once RETIRE is typed, and not during a Crisis', async () => {
    const user = userEvent.setup();
    const api = setUp(favor());
    const retire = await panelTitled('Retire Command');
    await user.click(within(retire).getByRole('button', { name: 'Retire Command…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire Command?' });
    const confirm = within(dialog).getByRole('button', { name: 'Retire' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await user.type(within(dialog).getByLabelText('Type RETIRE to confirm'), 'RETIRE');
    expect(confirm.disabled).toBe(false);
    await user.click(confirm);
    await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
    expect(await api.to('POST', COMMANDS)[0]?.json()).toEqual({
      type: 'retire-command',
      confirmation: 'RETIRE',
    });
  });

  it('closes Retire Command during a Collapse Crisis', async () => {
    setUp(favor({ collapse: CRISIS }));
    const retire = await panelTitled('Retire Command');
    expect(
      (within(retire).getByRole('button', { name: 'Retire Command…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('confirms before suppressing or purging the underground', async () => {
    const user = userEvent.setup();
    const api = setUp(favor({ underground: { since: START, share: 0.94 } }));
    const underground = await panelTitled('The underground');
    expect(within(underground).getByText(/94%/)).toBeDefined();
    await user.click(within(underground).getByRole('button', { name: 'Purge…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Purge the underground?' });
    expect(within(dialog).getByText(/an Atrocity/)).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Purge' }));
    await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
    expect(await api.to('POST', COMMANDS)[0]?.json()).toEqual({
      type: 'purge-underground',
      confirm: true,
    });
  });

  it('says the rule is over after a fall, with the way to play again', async () => {
    setUp(favor(), { at: NOW, fate: 'fallen', civilizationId: 'civilization-3' });
    expect(await screen.findByRole('heading', { name: 'Your rule is over' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Begin a new expedition' })).toBeDefined();
  });
});

describe('the Favor panel’s words (AR-0130)', () => {
  it('names trends, trouble and reasons', () => {
    expect(trendText({ trend: 'steady', restPoint: 50 })).toBe('Steady');
    expect(trendText({ trend: 'falling', restPoint: 40 })).toBe('Falling toward 40');
    expect(troubleText({ trouble: null })).toBe('None');
    expect(troubleText({ trouble: { area: 'research', strength: 0.25, severe: null } })).toBe(
      '25% slower research and puzzle readouts',
    );
    expect(favorReasonText('grant-concessions')).toBe('Concessions');
    expect(favorReasonText('faction-request')).toBe('Faction request');
  });

  it('puts the collapse stage and factions in trouble at the Overview', () => {
    const loaded = {
      view: view(favor({ collapse: CRISIS })) as never,
      receivedAt: NOW,
    };
    const overview = favorOverview({ galaxyId: GALAXY_ID, loaded });
    expect(overview.headline).toBe('Your people: Neutral (42.8)');
    expect(overview.attention?.map((a) => [a.tone, a.text])).toEqual([
      ['danger', 'Collapse Crisis: take a recovery action before it ends.'],
      ['warning', 'The Crew: 10% slower tasks; risks mutiny.'],
    ]);
  });
});
