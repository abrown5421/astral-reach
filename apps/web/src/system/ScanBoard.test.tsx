// The scan board (AR-0144): readings show as numbers on their plots, every puzzle action works from
// the board, the arrow keys move between plots, and Signature Profiles show as lower noise.
import { gameDays, gameHours, KnowledgePartSchema, type ScanView } from '@astral-reach/sim';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session, type Handler } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { plotLabel } from './ScanBoard';

const START = 1_767_225_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;
const SYSTEM_ID = 's-9-4:19-6:0';

const band = (name: ScanView['bands'][number]['band'], noise: number, profileFactor = 1) => ({
  band: name,
  noise,
  profileFactor,
});

function scan(overrides: Partial<ScanView> = {}): ScanView {
  return {
    columns: 4,
    rows: 3,
    regions: ['r1', 'r1', 'r2', 'r2', 'r1', 'r1', 'r2', 'r2', 'r3', 'r3', 'r3', 'r3'],
    budget: 8,
    remaining: 5,
    scans: [
      { n: 0, x: 1, y: 1, band: 'volatiles', reading: 12.4 },
      { n: 1, x: 1, y: 1, band: 'volatiles', reading: 15.1 },
      { n: 2, x: 3, y: 0, band: 'metals', reading: 3.2 },
    ],
    samples: [{ x: 2, y: 1, result: 'vein-edge' }],
    struck: [],
    bands: [
      band('metals', 10),
      band('volatiles', 8, 0.8),
      band('biological', 10),
      band('exotic', 10),
    ],
    scanDuration: gameDays(5),
    sampleDuration: gameDays(10),
    ...overrides,
  };
}

function view(board: ScanView) {
  const knowledge = KnowledgePartSchema.parse({
    currentSystemId: SYSTEM_ID,
    sweepDuration: gameHours(24),
    systems: [
      {
        id: SYSTEM_ID,
        code: 'PMG-3906',
        visited: true,
        charted: false,
        sweeps: 0,
        stars: [{ designation: 'PMG-3906', starClass: 'red-dwarf', color: 'red' }],
        bodies: [
          {
            id: 'b1',
            designation: 'PMG-3906 b',
            name: null,
            canName: false,
            parentId: null,
            kind: 'planet',
            orbit: 1,
            orbitalPeriod: gameDays(365),
            radius: 1,
            level: 2,
            capability: 1,
            orbital: null,
            detailed: null,
            ground: null,
            scan: board,
            surveys: [],
          },
        ],
      },
    ],
  });
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START,
    gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      knowledge,
      starChart: null,
    },
  };
}

function setUp(board: ScanView = scan(), extra: Record<string, Handler> = {}) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view(board) }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(board), events: [] }),
    ...extra,
  });
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  renderApp(`/galaxy/${GALAXY_ID}/system`, store);
  return api;
}

async function openBoard() {
  const list = await screen.findByRole('region', { name: 'In view' });
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(r));
  });
  await userEvent.click(within(list).getByRole('button', { name: 'PMG-3906 b, planet' }));
  return screen.findByRole('region', { name: 'Scan board of PMG-3906 b' });
}

async function sent(api: ReturnType<typeof fakeFetch>) {
  await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
  return api.to('POST', COMMANDS)[0]?.json();
}

describe('the scan board', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 800, height: 600 }),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows every reading as a number on its plot, and samples on theirs', async () => {
    setUp();
    const board = await openBoard();
    expect(
      within(board).getByText(
        '5 Scan Points of 8 left. Choose a plot with the mouse or the arrow keys.',
      ),
    ).toBeDefined();
    const plots = within(board).getAllByRole('gridcell');
    expect(plots).toHaveLength(12);
    const repeated = within(board).getByRole('button', {
      name: 'Plot 1, 1; region r1; readings: Volatiles 12.4, Volatiles 15.1',
    });
    expect(repeated.textContent).toBe('15.1V+1');
    expect(
      within(board).getByRole('button', {
        name: 'Plot 2, 1; region r2; no readings; Core Sample: vein edge',
      }).textContent,
    ).toBe('Vein edge');
  });

  it('moves between plots with the arrow keys', async () => {
    setUp();
    const board = await openBoard();
    const first = within(board).getByRole('button', { name: /^Plot 0, 0;/ });
    first.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Plot 1, 1;/);
    expect(within(board).getByText('Plot 1, 1')).toBeDefined();
  });

  it('places a Scan Point in the chosen band', async () => {
    const api = setUp();
    const board = await openBoard();
    await userEvent.click(within(board).getByRole('button', { name: /^Plot 3, 2;/ }));
    await userEvent.selectOptions(within(board).getByLabelText('Band'), 'volatiles');
    await userEvent.click(within(board).getByRole('button', { name: 'Place a Scan Point' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'place-scan',
      params: { systemId: SYSTEM_ID, bodyId: 'b1', x: 3, y: 2, band: 'volatiles' },
    });
  });

  it('takes a Core Sample, saying it uses a Scan Point', async () => {
    const api = setUp();
    const board = await openBoard();
    expect(within(board).getByText(/^Uses one Scan Point · 10 days base · Science/)).toBeDefined();
    await userEvent.click(within(board).getByRole('button', { name: /^Plot 1, 1;/ }));
    await userEvent.click(within(board).getByRole('button', { name: 'Take a Core Sample' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'core-sample',
      params: { systemId: SYSTEM_ID, bodyId: 'b1', x: 1, y: 1 },
    });
  });

  it('shows where a Signature Profile reduces noise, and struck deposits', async () => {
    setUp(
      scan({
        struck: [
          {
            id: 'd1',
            kind: 'vein',
            material: 'water-ice',
            amount: 5940,
            regionId: 'r1',
            bestPlot: { x: 1, y: 1 },
          },
        ],
      }),
    );
    const board = await openBoard();
    expect(
      within(board).getByText('Signature Profile: noise reduced in Volatiles (×0.8).'),
    ).toBeDefined();
    expect(within(board).getByText(/Volatiles ±8/)).toBeDefined();
    expect(
      within(board).getByText('water ice: exactly 5,940 kg in region r1, best plot 1, 1'),
    ).toBeDefined();
  });

  it('stops scans and samples when no Scan Points are left', async () => {
    setUp(scan({ remaining: 0 }));
    const board = await openBoard();
    expect(within(board).getByRole('button', { name: 'Place a Scan Point' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(board).getByRole('button', { name: 'Take a Core Sample' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(board).getByText('No Scan Points left on this body.')).toBeDefined();
  });

  it('shows a refused scan beside the controls', async () => {
    setUp(scan(), {
      [`POST ${COMMANDS}`]: () =>
        Response.json(
          {
            error: {
              code: 'NOT_ALLOWED',
              message: 'Telemetry’s queue is full.',
              requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
            },
          },
          { status: 403 },
        ),
    });
    const board = await openBoard();
    await userEvent.click(within(board).getByRole('button', { name: 'Place a Scan Point' }));
    expect((await within(board).findByRole('alert')).textContent).toBe(
      'Telemetry’s queue is full.',
    );
  });
});

describe('plot labels', () => {
  it('read a plot without regions', () => {
    expect(plotLabel(scan({ regions: null, scans: [], samples: [] }), { x: 0, y: 0 })).toBe(
      'Plot 0, 0; no readings',
    );
  });
});
