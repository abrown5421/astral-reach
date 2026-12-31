// The System panel (AR-0143): the system map shows only known bodies, the body panel shows only the
// facts a body's survey level reveals, and sweeps, surveys and naming start from it as commands.
import {
  gameDays,
  gameHours,
  KnowledgePartSchema,
  type KnownBody,
  type SurveyAction,
} from '@astral-reach/sim';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session, type Handler } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { readoutLines } from '../hud/event-text';
import { angleOf, bodyTitle, systemLayout } from './layout';

const START = 1_767_225_600_000;
const NOW = START + 3_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;
const SYSTEM_ID = 's-9-4:19-6:0';

const surveys = (problem3: string | null = null): SurveyAction[] => [
  {
    kind: 'orbital-scan',
    name: 'Orbital Scan',
    level: 1,
    lead: 'telemetry',
    support: 'science',
    baseDuration: gameHours(30),
    problem: null,
  },
  {
    kind: 'detailed-survey',
    name: 'Detailed Survey',
    level: 2,
    lead: 'science',
    support: 'telemetry',
    baseDuration: gameHours(120),
    problem: null,
  },
  {
    kind: 'ground-survey',
    name: 'Ground Survey',
    level: 3,
    lead: 'science',
    support: 'tactical',
    baseDuration: gameHours(240),
    problem: problem3,
  },
];

function body(id: string, designation: string, overrides: Partial<KnownBody> = {}): KnownBody {
  return {
    id,
    designation,
    name: null,
    canName: false,
    parentId: null,
    kind: 'planet',
    orbit: 1.2,
    orbitalPeriod: gameDays(400),
    radius: 1.1,
    level: 0,
    capability: 1,
    orbital: null,
    detailed: null,
    ground: null,
    scan: null,
    surveys: surveys(),
    ...overrides,
  } as KnownBody;
}

const SURVEYED = body('b2', 'PMG-3906 c', {
  level: 2,
  canName: true,
  orbital: {
    type: 'ice-world',
    gravity: 0.4,
    temperature: 120,
    atmosphere: { kind: 'thin', pressure: 0.05, gas: 'nitrogen' },
  },
  detailed: {
    regions: [{ id: 'r1', terrain: 'ice', climate: 'frozen', hazards: ['storms'] }],
    deposits: [
      {
        id: 'd1',
        material: 'water-ice',
        place: { kind: 'region', id: 'r1' },
        estimate: { low: 5200, high: 6700, text: 'roughly 5,200–6,700 kg' },
      },
    ],
    lifeSigns: false,
  },
});

function knowledge(bodies: KnownBody[] = [body('b1', 'PMG-3906 b'), SURVEYED]) {
  return KnowledgePartSchema.parse({
    currentSystemId: SYSTEM_ID,
    sweepDuration: gameHours(24),
    systems: [
      {
        id: SYSTEM_ID,
        code: 'PMG-3906',
        visited: true,
        charted: false,
        sweeps: 1,
        stars: [{ designation: 'PMG-3906', starClass: 'red-dwarf', color: 'red' }],
        bodies,
      },
    ],
  });
}

function view(parts: Record<string, unknown> = {}) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 2, hour: 0, dayOfYear: 2 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      knowledge: knowledge(),
      starChart: null,
      ...parts,
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

function setUp(path = 'system', extra: Record<string, Handler> = {}) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view() }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
    ...extra,
  });
  renderApp(`/galaxy/${GALAXY_ID}/${path}`, signedIn());
  return api;
}

async function sent(api: ReturnType<typeof fakeFetch>) {
  await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
  return api.to('POST', COMMANDS)[0]?.json();
}

async function choose(label: string) {
  const list = await screen.findByRole('region', { name: 'In view' });
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(r));
  });
  await userEvent.click(within(list).getByRole('button', { name: label }));
}

async function panel(name: string) {
  const heading = await screen.findByRole('heading', { name, level: 2 });
  const section = heading.closest('section');
  if (section === null) throw new Error(`No panel for ${name}.`);
  return section;
}

describe('the System panel', () => {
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

  it('maps the star, the known bodies and the vessel, and nothing else', async () => {
    setUp();
    const system = await panel('System PMG-3906');
    expect(
      within(system).getByText(/Red dwarf star · 2 bodies known · 1 System Sweep/),
    ).toBeDefined();
    const list = await screen.findByRole('region', { name: 'In view' });
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(r));
    });
    const names = within(list)
      .getAllByRole('button')
      .map((b) => b.textContent)
      .sort();
    expect(names).toEqual(
      ['PMG-3906 b, planet', 'PMG-3906 c, planet', 'PMG-3906, the star', 'Your vessel'].sort(),
    );
  });

  it('shows only the facts a body’s level reveals', async () => {
    setUp();
    await choose('PMG-3906 b, planet');
    const unsurveyed = await panel('PMG-3906 b');
    expect(within(unsurveyed).getByText('Not surveyed')).toBeDefined();
    expect(within(unsurveyed).queryByText('Gravity')).toBeNull();
    expect(within(unsurveyed).queryByRole('table')).toBeNull();

    await choose('PMG-3906 c, planet');
    const surveyed = await panel('PMG-3906 c');
    expect(within(surveyed).getByText('Detailed Survey (capability 1)')).toBeDefined();
    expect(within(surveyed).getByText('0.4 g')).toBeDefined();
    expect(within(surveyed).getByText('thin, 0.05 bar, mostly nitrogen')).toBeDefined();
    expect(within(surveyed).getByText('roughly 5,200–6,700 kg')).toBeDefined();
    expect(within(surveyed).getByText(/hazards: storms/)).toBeDefined();
    expect(within(surveyed).queryByText('Species')).toBeNull();
  });

  it('starts a System Sweep from the map', async () => {
    const api = setUp();
    const system = await panel('System PMG-3906');
    await userEvent.click(within(system).getByRole('button', { name: /Start a System Sweep/ }));
    expect(await sent(api)).toEqual({ type: 'start-task', kind: 'system-sweep' });
  });

  it('starts a survey of the chosen body, and shows what stops one', async () => {
    const stopped = knowledge([
      body('b1', 'PMG-3906 b', { surveys: surveys('There is nowhere to land on PMG-3906 b.') }),
    ]);
    const api = setUp('system', {
      [VIEW_PATH]: () => Response.json({ view: view({ knowledge: stopped }) }),
    });
    await choose('PMG-3906 b, planet');
    const planet = await panel('PMG-3906 b');
    expect(within(planet).getByRole('button', { name: 'Start Ground Survey' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(planet).getByText('There is nowhere to land on PMG-3906 b.')).toBeDefined();
    expect(within(planet).getByText(/Telemetry with Science/)).toBeDefined();
    await userEvent.click(within(planet).getByRole('button', { name: 'Start Orbital Scan' }));
    expect(await sent(api)).toEqual({
      type: 'start-task',
      kind: 'orbital-scan',
      params: { systemId: SYSTEM_ID, bodyId: 'b1' },
    });
  });

  it('names a body when the Commander holds the right, and only then', async () => {
    const api = setUp();
    await choose('PMG-3906 b, planet');
    expect(within(await panel('PMG-3906 b')).queryByLabelText('Name PMG-3906 b')).toBeNull();
    await choose('PMG-3906 c, planet');
    const surveyed = await panel('PMG-3906 c');
    await userEvent.type(within(surveyed).getByLabelText('Name PMG-3906 c'), 'Halcyon');
    await userEvent.click(within(surveyed).getByRole('button', { name: 'Name it' }));
    expect(await sent(api)).toEqual({
      type: 'name-body',
      systemId: SYSTEM_ID,
      bodyId: 'b2',
      name: 'Halcyon',
    });
  });

  it('shows a refused name beside the form', async () => {
    setUp('system', {
      [`POST ${COMMANDS}`]: () =>
        Response.json(
          {
            error: {
              code: 'VALIDATION',
              message: 'Write something first.',
              requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
            },
          },
          { status: 400 },
        ),
    });
    await choose('PMG-3906 c, planet');
    const surveyed = await panel('PMG-3906 c');
    await userEvent.type(within(surveyed).getByLabelText('Name PMG-3906 c'), 'x');
    await userEvent.click(within(surveyed).getByRole('button', { name: 'Name it' }));
    expect(await within(surveyed).findByText('Write something first.')).toBeDefined();
  });
});

describe('the Local Star Chart', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('waits for milestone 2', async () => {
    setUp('system/star-chart');
    expect(await screen.findByText(/comes with the Survey milestone/)).toBeDefined();
  });

  it('lists the stars in range with type and distance', async () => {
    const chart = {
      fromSystemId: SYSTEM_ID,
      range: 15,
      stars: [
        {
          systemId: 's-9-4:19-6:3',
          code: 'PMG-5228',
          starClass: 'yellow-dwarf',
          color: 'yellow',
          companions: 1,
          distance: 13,
          visited: false,
          charted: true,
        },
      ],
    };
    setUp('system/star-chart', {
      [VIEW_PATH]: () => Response.json({ view: view({ starChart: chart }) }),
    });
    const table = await screen.findByRole('table', { name: 'Stars in range' });
    const cells = within(table)
      .getAllByRole('cell')
      .map((c) => c.textContent);
    expect(cells).toEqual(['PMG-5228', 'Yellow dwarf with 1 companion', '13 ly', 'Charted']);
  });
});

describe('the system map layout', () => {
  it('keeps each body in place and puts moons by their planet', () => {
    const k = knowledge([
      body('b1', 'X b', { orbit: 4 }),
      body('b1-m1', 'X b-I', { parentId: 'b1', kind: 'moon', orbit: 0.01 }),
    ]);
    const system = k.systems[0];
    if (system === undefined) throw new Error('no system');
    const layout = systemLayout(system, false);
    expect(layout.objects.map((o) => o.id)).toEqual(['star', 'b1', 'b1-m1']);
    const [, planet, moon] = layout.objects;
    expect(Math.hypot(planet?.x ?? 0, planet?.y ?? 0)).toBeCloseTo(60);
    expect(
      Math.hypot((moon?.x ?? 0) - (planet?.x ?? 0), (moon?.y ?? 0) - (planet?.y ?? 0)),
    ).toBeCloseTo(16);
    expect(angleOf('b1')).toBe(angleOf('b1'));
    expect(layout.bounds.maxX).toBeGreaterThan(60);
  });

  it('shows a name beside its designation', () => {
    expect(bodyTitle({ name: 'Halcyon', designation: 'X b' })).toBe('Halcyon (X b)');
    expect(bodyTitle({ name: null, designation: 'X b' })).toBe('X b');
  });
});

describe('readouts in the feed', () => {
  it('reads a sweep’s finds, a survey’s hint and a Core Sample’s line', () => {
    expect(
      readoutLines({
        found: [{ designation: 'X b-I' }, { designation: 'X c' }],
        moreMayRemain: true,
      }),
    ).toEqual(['Found X b-I, X c.', 'More may remain.']);
    expect(readoutLines({ found: [], moreMayRemain: false })).toEqual(['Nothing new found.']);
    expect(readoutLines({ hint: 'Strong signals below.' })).toEqual(['Strong signals below.']);
    expect(readoutLines({ line: 'Struck the vein’s core.' })).toEqual(['Struck the vein’s core.']);
    expect(readoutLines(null)).toEqual([]);
  });
});

describe('body angles', () => {
  it('spread neighboring IDs around the star', () => {
    const angles = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map(angleOf);
    const spread = Math.max(...angles) - Math.min(...angles);
    expect(spread).toBeGreaterThan(Math.PI);
  });
});
