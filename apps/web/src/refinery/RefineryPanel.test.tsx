// The Refinery and Cargo panels and mining from the body panel (AR-0161): the board's dials, test
// batches and their spectra, saving a Process, Science's analysis, production runs, the hold by
// category and fabrication. Each action sends its command.
import { gameDays } from '@astral-reach/sim';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import type { LoadedView } from '../galaxy/view-api';
import { MiningActions } from './MiningActions';
import { refiningReadout } from './RefineryPanel';

const START = 1_767_225_600_000;
const NOW = START + 3_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const shares = [0.02, 0.03, 0.02, 0.02, 0.05, 0.02, 0.6, 0.2, 0.04];
const SPECTRUM = shares.map((share, i) => ({ behavior: `nt-${String(i + 1)}`, share }));

const refinery = {
  settings: [
    { id: 'temperature', name: 'Temperature' },
    { id: 'fieldStrength', name: 'Field Strength' },
    { id: 'gravityGradient', name: 'Gravity Gradient' },
  ],
  steps: 7,
  testBatchTime: 1_800_000,
  batchLimit: 40,
  processes: [
    {
      id: 'standard-nt-7',
      name: 'A.R.I. Standard Protocol: NT-7 (Bond)',
      behavior: 'nt-7',
      variant: null,
      settings: null,
      standard: true,
      orePerKg: 6,
    },
    {
      id: 'standard-nt-9',
      name: 'A.R.I. Standard Protocol: NT-9 (Fold)',
      behavior: 'nt-9',
      variant: null,
      settings: null,
      standard: true,
      orePerKg: 120,
    },
    {
      id: 'artifact-3',
      name: 'Clean NT-9 (Fold) Process',
      behavior: 'nt-9',
      variant: 'clean',
      settings: { temperature: 3, fieldStrength: 5, gravityGradient: 4 },
      standard: false,
      orePerKg: 38.5,
    },
  ],
  ore: [
    { grade: 'residual', kg: 120 },
    { grade: 'poor', kg: 0 },
    { grade: 'standard', kg: 396 },
    { grade: 'rich', kg: 60 },
  ],
  tests: [
    {
      settings: { temperature: 4, fieldStrength: 4, gravityGradient: 4 },
      target: 'nt-9',
      grade: 'standard',
      ore: 4,
      spectrum: SPECTRUM,
      hints: ['NT-9 (Fold) trace detected.'],
      incident: false,
      at: NOW - 60_000,
    },
  ],
};

const stockpiles = {
  vessel: {
    capacity: 2000,
    used: 1036,
    free: 964,
    items: [
      { id: 'water-ice', name: 'Water Ice', category: 'volatiles-and-gases', tier: 'raw', kg: 60 },
      { id: 'iron-ore', name: 'Iron Ore', category: 'metals-and-minerals', tier: 'raw', kg: 160 },
      {
        id: 'nutrillium-ore-standard',
        name: 'Standard Nutrillium Ore',
        category: 'nutrillium',
        tier: 'raw',
        kg: 396,
      },
    ],
  },
};

const fabrication = {
  mostBatches: 10,
  recipes: [
    {
      id: 'water',
      name: 'Melt and filter Water Ice',
      kind: 'refine-material',
      inputs: [{ id: 'water-ice', name: 'Water Ice', kg: 10 }],
      output: { id: 'water', name: 'Water', kg: 9 },
      time: 900_000,
      facility: 'vessel',
      available: true,
      batchesOnHand: 6,
    },
    {
      id: 'structural-frame',
      name: 'Build a Structural Frame',
      kind: 'build-component',
      inputs: [
        { id: 'steel', name: 'Steel', kg: 20 },
        { id: 'aluminum', name: 'Aluminum', kg: 10 },
      ],
      output: { id: 'structural-frame', name: 'Structural Frame', kg: 25 },
      time: 7_200_000,
      facility: 'vessel',
      available: true,
      batchesOnHand: 0,
    },
    {
      id: 'stainless-steel',
      name: 'Alloy Stainless Steel',
      kind: 'refine-material',
      inputs: [{ id: 'iron', name: 'Iron', kg: 6 }],
      output: { id: 'stainless-steel', name: 'Stainless steel', kg: 8 },
      time: 2_400_000,
      facility: 'fabricator',
      available: false,
      batchesOnHand: 0,
    },
  ],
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
      refinery,
      stockpiles,
      fabrication,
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

describe('the Refinery panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('runs a test batch at the dials’ settings', async () => {
    const api = setUp('refinery');
    await userEvent.selectOptions(await screen.findByLabelText('Temperature'), '6');
    await userEvent.selectOptions(screen.getByLabelText('Gravity Gradient'), '2');
    await userEvent.selectOptions(
      screen.getByLabelText('Ore grade', { selector: 'select' }),
      'rich',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Run a test batch' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'test-batch',
      params: {
        settings: { temperature: 6, fieldStrength: 4, gravityGradient: 2 },
        ore: 3,
        grade: 'rich',
        target: 'nt-9',
      },
    });
  });

  it('shows each batch’s spectrum and hints, and saves its settings as a Process', async () => {
    const api = setUp('refinery');
    const table = await screen.findByRole('table', { name: 'Test batches, newest first' });
    const chart = within(table).getByRole('img');
    expect(chart.getAttribute('aria-label')).toMatch(
      /^Spectrum: NT-1 \(.+\) 2%, .*NT-7 \(.+\) 60%/,
    );
    expect(within(table).getByText('NT-7 60%, NT-8 20%, NT-5 5%')).toBeDefined();
    expect(within(table).getByText('NT-9 (Fold) trace detected.')).toBeDefined();
    await userEvent.click(within(table).getByRole('button', { name: /^Save as NT-9 .* Process$/ }));
    expect(await sent(api)).toEqual({
      type: 'save-process',
      settings: { temperature: 4, fieldStrength: 4, gravityGradient: 4 },
      behavior: 'nt-9',
    });
  });

  it('asks Science to analyze', async () => {
    const api = setUp('refinery');
    await userEvent.click(await screen.findByRole('button', { name: 'Analyze results (Science)' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'analyze-results',
      params: { target: 'nt-9' },
    });
  });

  it('lists the Processes and runs one on a standing order', async () => {
    const api = setUp('refinery');
    const table = await screen.findByRole('table', { name: 'Processes' });
    const rows = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1]?.textContent);
    expect(rows).toEqual(['A.R.I. Standard Protocol', 'A.R.I. Standard Protocol', 'Clean']);
    await userEvent.selectOptions(screen.getByLabelText('Process to run'), 'artifact-3');
    await userEvent.click(screen.getByLabelText(/Standing order/));
    await userEvent.click(screen.getByRole('button', { name: 'Run the Process' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'run-process',
      params: { process: 'artifact-3', ore: 40, grade: 'standard', repeat: true },
    });
  });

  it('reads Science’s window and a production run in plain words', () => {
    expect(
      refiningReadout('analyze-results', {
        summary: 'A NT-9 (Fold) peak lies within the marked steps.',
        window: { temperature: [2, 4], fieldStrength: [3, 5], gravityGradient: [5, 7] },
      }),
    ).toBe(
      'A NT-9 (Fold) peak lies within the marked steps. Temperature 2–4, Field Strength 3–5, Gravity Gradient 5–7.',
    );
    expect(
      refiningReadout('run-process', {
        process: 'Clean NT-9 (Fold) Process',
        behavior: 'nt-9',
        kg: 1.04,
      }),
    ).toBe('Clean NT-9 (Fold) Process made 1.04 kg of NT-9 (Fold).');
    expect(refiningReadout('test-batch', { incident: 'The batch flared and was lost.' })).toBe(
      'The batch flared and was lost.',
    );
  });
});

describe('the Cargo panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the hold by category, matching the view', async () => {
    setUp('cargo');
    expect(await screen.findByText(/1,036 kg of 2,000 kg in use, 964 kg free\./)).toBeDefined();
    const nutrillium = screen.getByRole('table', { name: 'Nutrillium' });
    expect(within(nutrillium).getByText('Standard Nutrillium Ore')).toBeDefined();
    expect(within(nutrillium).getByText('396 kg')).toBeDefined();
    expect(screen.getByRole('table', { name: 'Volatiles and gases' })).toBeDefined();
  });

  it('runs a recipe from the fabrication board, and only those the vessel can run', async () => {
    const api = setUp('cargo');
    const table = await screen.findByRole('table', { name: 'Recipes on the vessel' });
    expect(within(table).queryByText('Alloy Stainless Steel')).toBeNull();
    expect(
      within(table).getByRole('button', { name: 'Start: Build a Structural Frame' }),
    ).toHaveProperty('disabled', true);
    const field = within(table).getByLabelText('Batches of Melt and filter Water Ice');
    await userEvent.clear(field);
    await userEvent.type(field, '3');
    await userEvent.click(
      within(table).getByRole('button', { name: 'Start: Melt and filter Water Ice' }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'refine-material',
      params: { recipe: 'water', batches: 3 },
    });
  });
});

describe('mining from the body panel', () => {
  afterEach(() => vi.unstubAllGlobals());

  const mining = {
    bodyId: 'b1',
    batchTime: gameDays(30),
    deposits: [
      {
        depositId: 'd-0',
        material: 'iron-ore',
        name: 'Iron Ore',
        face: 0.75,
        options: [
          { policy: 'sustainable', kg: 96, problem: null, recovery: gameDays(120) },
          { policy: 'strip', kg: 144, problem: null, recovery: gameDays(300) },
        ],
      },
      {
        depositId: 'd-1',
        material: 'bauxite',
        name: 'Bauxite',
        face: 0.5,
        options: [
          {
            policy: 'sustainable',
            kg: 0,
            problem:
              'Mining more Bauxite here would strip the face. Strip it, or wait for it to recover.',
            recovery: null,
          },
          { policy: 'strip', kg: 60, problem: null, recovery: gameDays(400) },
        ],
      },
    ],
  };

  function loadedWith(part: unknown): LoadedView {
    return {
      view: { ...view(), parts: { ...view().parts, mining: part } },
      receivedAt: NOW,
    } as unknown as LoadedView;
  }

  it('offers each policy’s batch on the body the vessel orbits, with its refusals', async () => {
    const api = fakeFetch({
      [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
    });
    const store = makeStore();
    store.dispatch(sessionStarted(session('token-1')));
    render(
      <Provider store={store}>
        <MiningActions galaxyId={GALAXY_ID} loaded={loadedWith(mining)} bodyId="b1" />
      </Provider>,
    );
    const table = screen.getByRole('table', { name: 'Mining' });
    expect(within(table).getByText('75%')).toBeDefined();
    expect(within(table).getByText(/would strip the face/)).toBeDefined();
    await userEvent.click(
      within(table).getByRole('button', { name: /^Mine 144 kg of Iron Ore \(strip, recovers in/ }),
    );
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'mine-deposit',
      params: { bodyId: 'b1', depositId: 'd-0', policy: 'strip' },
    });
  });

  it('shows nothing for a body the vessel doesn’t orbit', () => {
    const store = makeStore();
    const { container } = render(
      <Provider store={store}>
        <MiningActions galaxyId={GALAXY_ID} loaded={loadedWith(mining)} bodyId="b2" />
      </Provider>,
    );
    expect(container.textContent).toBe('');
  });
});
