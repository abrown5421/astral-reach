// The Manifest and Medical panels, the Lab Board and hunting from the body panel (AR-0171): the
// clocks and stores, waking and rationing, treating, research, resistance, supplies, lab tests and
// naming the pathogen. Each action sends its command.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { HuntingActions } from './HuntingActions';
import { medicalReadout } from './MedicalPanel';

const START = 1_767_225_600_000;
const NOW = START + 3_600_000;
const DAY = 24 * 3_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const signatures = (culture: string, stain: string) => ({
  culture,
  stain,
  'sequencing-panel': 'family A',
  'exposure-tracing': 'fauna',
});

const manifest = {
  starting: {
    crew: 90,
    passengers: 2410,
    food: 160_000,
    water: 900,
    oxygen: 400,
    nitrogen: 300,
    medpacs: 35,
    credits: 800,
    nt7: 180,
    nt8: 40,
    nt9: 2,
    cargo: [{ material: 'steel', name: 'Steel', kg: 12 }],
    value: 125_000,
  },
  stores: {
    food: 2_000,
    water: 900,
    oxygen: 400,
    nitrogen: 300,
    medpacs: 30,
    credits: 800,
  },
  food: { awake: 90, perYear: 22_500, runsOutAt: NOW + DAY / 12, rationing: false },
  injuries: [
    {
      id: 'injury-1',
      department: 'engineering',
      count: 3,
      severity: 'serious',
      cause: 'hunting',
      treated: false,
      changesAt: NOW + DAY / 4,
    },
  ],
  outbreaks: [
    {
      id: 'outbreak-1',
      type: 'fungal',
      step: 2,
      level: 'mild',
      source: 'hunting',
      startedAt: NOW - 60_000,
      held: false,
      changesAt: NOW + 3 * 3_600_000,
      symptom: 'cough',
      pathogenId: null,
      lab: {
        results: { culture: 'slow growth' },
        ruledOut: [],
        candidates: [
          {
            pathogenId: 'pathogen-3',
            symptoms: ['cough', 'rash'],
            spreadsBy: ['landing', 'hunting', 'eating', 'trade'],
            signatures: signatures('slow growth', 'negative'),
          },
          {
            pathogenId: 'pathogen-9',
            symptoms: ['cough', 'fever'],
            spreadsBy: ['landing', 'hunting', 'eating', 'enclave'],
            signatures: signatures('slow growth', 'positive'),
          },
          {
            pathogenId: 'pathogen-12',
            symptoms: ['cough', 'tremors'],
            spreadsBy: ['landing', 'hunting', 'enclave', 'trade'],
            signatures: signatures('fast growth', 'positive'),
          },
        ],
        remaining: ['pathogen-3', 'pathogen-9'],
      },
    },
  ],
  outputLoss: 0.1,
  medicine: {
    seen: ['fungal'],
    researched: ['viral'],
    resistance: { viral: 1, bacterial: 0, fungal: 5 },
    supplies: { antiviral: 20, antibacterial: 0, antifungal: 0 },
  },
  passengers: {
    cryo: 2_400,
    awake: 10,
    wakeOrder: 0,
    nt7PerMonth: 2,
    nextUpkeepAt: NOW + DAY / 12,
    nt7RunsOutAt: NOW + 7 * DAY,
  },
};

function view() {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 2, hour: 0, dayOfYear: 2 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      manifest,
    },
  };
}

function setUp(path: string) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view() }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
  });
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  renderApp(`/galaxy/${GALAXY_ID}/${path}`, store);
  return api;
}

async function sent(api: ReturnType<typeof fakeFetch>) {
  await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
  return api.to('POST', COMMANDS)[0]?.json();
}

describe('the Manifest panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the clocks and the stores', async () => {
    setUp('manifest');
    const clocks = await screen.findByRole('region', { name: 'Clocks' });
    expect(within(clocks).getByText('90 people, 22,500 kg a game year')).toBeDefined();
    expect(within(clocks).getByText(/2,400 passengers/)).toBeDefined();
    const stores = screen.getByRole('region', { name: 'Ship stores' });
    expect(within(stores).getByText('2,000 kg')).toBeDefined();
  });

  it('wakes passengers', async () => {
    const api = setUp('manifest');
    const wake = await screen.findByLabelText(/^Passengers to wake/);
    await userEvent.clear(wake);
    await userEvent.type(wake, '25');
    await userEvent.click(screen.getByRole('button', { name: 'Wake passengers' }));
    expect(await sent(api)).toEqual({ type: 'wake-passengers', count: 25 });
  });

  it('sets the wake order', async () => {
    const api = setUp('manifest');
    const order = await screen.findByLabelText(/^Wake order/);
    await userEvent.clear(order);
    await userEvent.type(order, '50');
    await userEvent.click(screen.getByRole('button', { name: 'Set the wake order' }));
    expect(await sent(api)).toEqual({ type: 'set-wake-order', perMonth: 50 });
  });

  it('returns woken passengers to cryo', async () => {
    const api = setUp('manifest');
    const back = await screen.findByLabelText(/^Passengers to return to cryo/);
    await userEvent.clear(back);
    await userEvent.type(back, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Return to cryo' }));
    expect(await sent(api)).toEqual({ type: 'return-to-cryo', count: 10 });
  });

  it('turns rationing on', async () => {
    const api = setUp('manifest');
    await userEvent.click(await screen.findByLabelText(/^Rationing/));
    expect(await sent(api)).toEqual({ type: 'set-rationing', on: true });
  });
});

describe('the Medical panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('treats an outbreak with Medpacs or a researched treatment', async () => {
    const api = setUp('medical');
    const table = await screen.findByRole('table', { name: 'Outbreaks among the crew' });
    expect(within(table).getByText('Unknown: 2 candidates')).toBeDefined();
    await userEvent.click(
      within(table).getByRole('button', { name: 'Treat with Antivirals: fungal' }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'treat-outbreak',
      params: { outbreakId: 'outbreak-1', treatment: 'antiviral' },
    });
  });

  it('runs a lab test from the Lab Board, and shows what is done', async () => {
    const api = setUp('medical');
    const board = await screen.findByRole('region', { name: 'Lab Board: fungal outbreak' });
    expect(within(board).getByRole('button', { name: 'Culture: slow growth' })).toHaveProperty(
      'disabled',
      true,
    );
    const candidates = within(board).getByRole('table', { name: 'Candidate profiles' });
    const status = within(candidates)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1]?.textContent);
    expect(status).toEqual(['Possible', 'Possible', 'Ruled out']);
    await userEvent.click(within(board).getByRole('button', { name: 'Run: Stain' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'lab-test',
      params: { outbreakId: 'outbreak-1', test: 'stain' },
    });
  });

  it('names the pathogen with a Treatment Trial, only for candidates left', async () => {
    const api = setUp('medical');
    const board = await screen.findByRole('region', { name: 'Lab Board: fungal outbreak' });
    expect(
      within(board).queryByRole('button', { name: 'Treatment Trial: pathogen-12' }),
    ).toBeNull();
    await userEvent.click(
      within(board).getByRole('button', { name: 'Treatment Trial: pathogen-9' }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'treatment-trial',
      params: { outbreakId: 'outbreak-1', pathogenId: 'pathogen-9' },
    });
  });

  it('treats injured crew', async () => {
    const api = setUp('medical');
    const table = await screen.findByRole('table', {
      name: 'Injured crew, out of their departments',
    });
    await userEvent.click(
      within(table).getByRole('button', { name: 'Treat: Engineering, 3 crew' }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'treat-injuries',
      params: { injuryId: 'injury-1' },
    });
  });

  it('researches a treatment once samples are in, and builds resistance up to five', async () => {
    const api = setUp('medical');
    const table = await screen.findByRole('table', { name: 'By infection type' });
    expect(within(table).getByText('Antivirals: researched')).toBeDefined();
    expect(within(table).getByText('Needs samples from an outbreak')).toBeDefined();
    expect(within(table).queryByRole('button', { name: 'Build Resistance: fungal' })).toBeNull();
    await userEvent.click(within(table).getByRole('button', { name: 'Research Antifungals' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'research-treatment',
      params: { type: 'fungal' },
    });
  });

  it('builds resistance', async () => {
    const api = setUp('medical');
    const table = await screen.findByRole('table', { name: 'By infection type' });
    await userEvent.click(
      within(table).getByRole('button', { name: 'Build Resistance: bacterial' }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'build-resistance',
      params: { type: 'bacterial' },
    });
  });

  it('makes researched treatments, with Solace Lichen if asked', async () => {
    const api = setUp('medical');
    await userEvent.selectOptions(await screen.findByLabelText('Supply'), 'antiviral');
    expect(
      (screen.getByLabelText('Supply') as HTMLSelectElement).querySelectorAll('option'),
    ).toHaveLength(2);
    await userEvent.click(screen.getByLabelText('Use Solace Lichen'));
    await userEvent.click(screen.getByRole('button', { name: 'Make Medical Supplies' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'make-medical-supplies',
      params: { supply: 'antiviral', batches: 1, lichen: true },
    });
  });

  it('reads lab tests and trials in plain words', () => {
    expect(
      medicalReadout('lab-test', {
        test: 'stain',
        result: 'negative',
        remaining: ['pathogen-3'],
        ruledOut: ['pathogen-9'],
      }),
    ).toBe('Stain read negative. Ruled out: pathogen-9. Left: pathogen-3.');
    expect(
      medicalReadout('treatment-trial', {
        pathogenId: 'pathogen-3',
        correct: true,
        protocol: null,
      }),
    ).toBe('pathogen-3 it is: a Pathogen Profile saved.');
    expect(
      medicalReadout('treatment-trial', {
        pathogenId: 'pathogen-9',
        correct: false,
        remaining: ['pathogen-3'],
      }),
    ).toBe('Not pathogen-9. Left: pathogen-3.');
  });
});

describe('hunting from the body panel', () => {
  afterEach(() => vi.unstubAllGlobals());

  const body = {
    id: 'b2',
    ground: {
      species: [
        { id: 'b2:sp1', form: 'grazer', habitat: 'plains', sapient: false, huntable: true },
        {
          id: 'b2:sp2',
          form: 'reef-builder',
          habitat: 'shallows',
          sapient: false,
          huntable: false,
        },
      ],
      landingSites: ['r-1'],
    },
  };

  function renderHunting() {
    const api = fakeFetch({
      [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
    });
    const store = makeStore();
    store.dispatch(sessionStarted(session('token-1')));
    render(
      <Provider store={store}>
        <HuntingActions galaxyId={GALAXY_ID} body={body as never} />
      </Provider>,
    );
    return api;
  }

  it('hunts a huntable species', async () => {
    const api = renderHunting();
    const table = screen.getByRole('table', { name: 'Hunting' });
    expect(within(table).queryByText(/Reef builder/)).toBeNull();
    await userEvent.click(within(table).getByRole('button', { name: 'Hunt: Grazer sp1' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'hunt',
      params: { bodyId: 'b2', speciesId: 'b2:sp1' },
    });
  });

  it('surveys a species', async () => {
    const api = renderHunting();
    await userEvent.click(screen.getByRole('button', { name: 'Species Survey: Grazer sp1' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'survey-species',
      params: { bodyId: 'b2', speciesId: 'b2:sp1' },
    });
  });
});
