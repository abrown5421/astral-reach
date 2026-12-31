// The Departments panel (AR-0108): heads, crew, levels, task slots, timers and queues, and every
// command it sends.
import { DepartmentsPartSchema, gameDays, type DepartmentsPart } from '@astral-reach/sim';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session, type Handler } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;
const HOUR = 3_600_000;
const NOW = START + HOUR;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const COMMANDS = `/api/galaxies/${GALAXY_ID}/commands`;

const trait = (id: string, name: string, benefit: string, drawback: string) => ({
  id,
  name,
  benefit: { axis: 'quality', text: benefit },
  drawback: { axis: 'risk', text: drawback },
});
const DARING = trait('daring', 'Daring', 'better results', 'more mishaps');
const CAUTIOUS = trait('cautious', 'Cautious', 'fewer mishaps', 'slower tasks');
const DRIVEN = trait('driven', 'Driven', 'faster tasks', 'more mishaps');

const TEN_DAYS = gameDays(10);
const breakdown = {
  base: TEN_DAYS,
  crew: 0.8,
  head: 1,
  level: 1,
  morale: 1.25,
  duration: TEN_DAYS,
};

function department(id: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    name,
    unlocked: true,
    level: 1,
    levelCap: 1,
    nextLevel: {
      level: 2,
      baseDuration: TEN_DAYS,
      inputs: [],
      blocked: 'Science needs a milestone to reach level 2.',
    },
    quality: 1,
    crew: 12,
    head: {
      id: `head-${id}`,
      age: 41,
      appointedAt: START,
      trait: DARING,
    },
    candidates: [],
    slots: 2,
    running: [],
    queue: [],
    queueLength: 3,
    taskKinds: [
      { id: 'survey', name: 'Stand-in survey', support: null },
      { id: 'assay', name: 'Stand-in assay', support: 'mining-and-refining' },
      { id: 'raise-department-level', name: 'Raise department level', support: null },
      // Surveys are aimed at a body: they start from the system map, not here.
      { id: 'detailed-survey', name: 'Detailed survey', support: 'telemetry' },
    ],
    ...overrides,
  };
}

function departmentsPart(overrides: Record<string, unknown> = {}): DepartmentsPart {
  return DepartmentsPartSchema.parse({
    departments: [
      department('science', 'Science', {
        running: [
          {
            id: 'task-1',
            kind: 'survey',
            name: 'Stand-in survey',
            role: 'lead',
            partner: null,
            startedAt: START,
            endsAt: START + 10 * HOUR,
            breakdown,
          },
          {
            id: 'task-2',
            kind: 'assay',
            name: 'Stand-in assay',
            role: 'lead',
            partner: 'mining-and-refining',
            startedAt: START,
            endsAt: START + 12 * HOUR,
            breakdown,
          },
        ],
        queue: [
          { id: 'task-3', kind: 'survey', name: 'Survey north', partner: null, queuedAt: START },
          { id: 'task-4', kind: 'survey', name: 'Survey south', partner: null, queuedAt: START },
          { id: 'task-5', kind: 'survey', name: 'Survey west', partner: null, queuedAt: START },
        ],
      }),
      department('engineering', 'Engineering', {
        head: null,
        candidates: [
          { id: 'head-7', age: 33, trait: CAUTIOUS },
          { id: 'head-8', age: 47, trait: DRIVEN },
        ],
        taskKinds: [
          { id: 'raise-department-level', name: 'Raise department level', support: null },
        ],
        nextLevel: { level: 2, baseDuration: TEN_DAYS, inputs: [], blocked: null },
        levelCap: 2,
      }),
      department('farming', 'Farming', { unlocked: false }),
    ],
    crewTotal: 24,
    transfers: [{ from: 'science', to: 'engineering', count: 3, arrivesAt: START + 5 * HOUR }],
    crewInTransfer: 3,
    ...overrides,
  });
}

function view(part: DepartmentsPart = departmentsPart()) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: NOW,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      departments: part,
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

function setUp(extra: Record<string, Handler> = {}) {
  const api = fakeFetch({
    [VIEW_PATH]: () => Response.json({ view: view() }),
    'GET /api/me': () => Response.json(profile()),
    [`POST ${COMMANDS}`]: () => Response.json({ view: view(), events: [] }),
    ...extra,
  });
  renderApp(`/galaxy/${GALAXY_ID}/departments`, signedIn());
  return api;
}

async function card(name: string) {
  const heading = await screen.findByRole('heading', { name, level: 2 });
  const section = heading.closest('section');
  if (section === null) throw new Error(`No panel for ${name}.`);
  return section;
}

async function sent(api: ReturnType<typeof fakeFetch>) {
  await waitFor(() => expect(api.to('POST', COMMANDS)).toHaveLength(1));
  return api.to('POST', COMMANDS)[0]?.json();
}

describe('the Departments panel', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows each open department: head trait in plain words, crew, slots, tasks and queue', async () => {
    setUp();
    const science = await card('Science');
    expect(
      within(science).getByText(/Daring: better results, but more mishaps\. Age 41\./),
    ).toBeDefined();
    expect(within(science).getByText('2 of 2 in use')).toBeDefined();
    expect(within(science).getAllByRole('listitem')[0]?.textContent).toMatch(/^Stand-in survey/);
    expect(within(science).getAllByRole('listitem')[1]?.textContent).toMatch(
      /^Stand-in assay \(with Mining and Refining\)/,
    );
    expect(within(science).getByText('Queue (3 of 3)')).toBeDefined();
    expect(within(science).getAllByRole('timer').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/^Farming: they open as your civilization grows/)).toBeDefined();
  });

  it('shows every duration factor in a tooltip tied to its button', async () => {
    setUp();
    const science = await card('Science');
    const button = within(science).getByRole('button', { name: 'Factors of Stand-in survey' });
    const tooltip = document.getElementById(button.getAttribute('aria-describedby') ?? '');
    expect(tooltip?.getAttribute('role')).toBe('tooltip');
    expect(tooltip?.textContent).toContain('Base time: 10 days');
    expect(tooltip?.textContent).toContain('Crew: ×0.80');
    expect(tooltip?.textContent).toContain('Morale: ×1.25');
  });

  it('queues a new task when the slots are taken, and says when the queue is full', async () => {
    setUp();
    const science = await card('Science');
    // Both slots and all three queue places are taken.
    expect(within(science).getByRole('button', { name: 'Queue' })).toHaveProperty('disabled', true);
    expect(within(science).getByText('The queue is full.')).toBeDefined();
    const options = within(within(science).getByLabelText('New Science task'))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options).toEqual(['Stand-in survey', 'Stand-in assay (with Mining and Refining)']);
  });

  it('starts a task in a free slot', async () => {
    const part = departmentsPart();
    const science = part.departments[0];
    if (science === undefined) throw new Error('No Science.');
    const free = { ...part, departments: [{ ...science, running: [], queue: [] }] };
    const api = setUp({ [VIEW_PATH]: () => Response.json({ view: view(free) }) });
    const panel = await card('Science');
    await userEvent.selectOptions(within(panel).getByLabelText('New Science task'), 'assay');
    await userEvent.click(within(panel).getByRole('button', { name: 'Start' }));
    expect(await sent(api)).toEqual({ type: 'start-task', kind: 'assay' });
  });

  it('reorders the queue', async () => {
    const api = setUp();
    const science = await card('Science');
    expect(within(science).getByRole('button', { name: 'Move Survey north up' })).toHaveProperty(
      'disabled',
      true,
    );
    await userEvent.click(within(science).getByRole('button', { name: 'Move Survey north down' }));
    expect(await sent(api)).toEqual({
      type: 'reorder-queue',
      department: 'science',
      taskIds: ['task-4', 'task-3', 'task-5'],
    });
  });

  it('removes a queued task', async () => {
    const api = setUp();
    const science = await card('Science');
    await userEvent.click(
      within(science).getByRole('button', { name: 'Remove Survey west from the queue' }),
    );
    expect(await sent(api)).toEqual({ type: 'remove-queued-task', taskId: 'task-5' });
  });

  it('cancels a running task only after confirming, saying what comes back', async () => {
    const api = setUp();
    const science = await card('Science');
    const [first] = within(science).getAllByRole('button', { name: 'Cancel' });
    if (first === undefined) throw new Error('No Cancel button.');
    await userEvent.click(first);
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel Stand-in survey?' });
    expect(within(dialog).getByText(/Its inputs come back in full/)).toBeDefined();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep it running' }));
    expect(api.to('POST', COMMANDS)).toHaveLength(0);
    await userEvent.click(first);
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel task' }),
    );
    expect(await sent(api)).toEqual({ type: 'cancel-task', taskId: 'task-1' });
  });

  it('shows a vacancy at the Overview and lets the Commander choose a candidate', async () => {
    const api = setUp();
    const engineering = await card('Engineering');
    expect(within(engineering).getByText('A Deputy (no benefit, no drawback)')).toBeDefined();
    const candidates = within(engineering).getByRole('region', {
      name: 'Candidates for head of Engineering',
    });
    expect(
      within(candidates).getByText(/Cautious: fewer mishaps, but slower tasks\. Age 33\./),
    ).toBeDefined();
    await userEvent.click(
      within(candidates).getByRole('button', {
        name: 'Choose the Driven candidate as head of Engineering',
      }),
    );
    expect(await sent(api)).toEqual({
      type: 'choose-head',
      department: 'engineering',
      candidateId: 'head-8',
    });
  });

  it('shows why a level raise is blocked, and raises when it can', async () => {
    const api = setUp();
    const science = await card('Science');
    expect(
      within(science).getByText('Not yet: Science needs a milestone to reach level 2.'),
    ).toBeDefined();
    expect(within(science).getByRole('button', { name: 'Raise to level 2' })).toHaveProperty(
      'disabled',
      true,
    );
    const engineering = await card('Engineering');
    expect(within(engineering).getByText(/about 10 days before its factors/)).toBeDefined();
    await userEvent.click(within(engineering).getByRole('button', { name: 'Raise to level 2' }));
    expect(await sent(api)).toEqual({ type: 'raise-department-level', department: 'engineering' });
  });

  it('shows crew transfers with timers and sends a transfer', async () => {
    const api = setUp();
    const crew = await card('Crew');
    expect(within(crew).getByText('3 crew, Science to Engineering')).toBeDefined();
    expect(
      within(crew).getByRole('timer', { name: /3 crew, Science to Engineering/ }),
    ).toBeDefined();
    const count = within(crew).getByLabelText('Crew');
    await userEvent.clear(count);
    await userEvent.type(count, '4');
    await userEvent.click(within(crew).getByRole('button', { name: 'Transfer' }));
    expect(await sent(api)).toEqual({
      type: 'transfer-crew',
      from: 'science',
      to: 'engineering',
      count: 4,
    });
  });

  it('shows a refusal next to the control that sent it', async () => {
    setUp({
      [`POST ${COMMANDS}`]: () =>
        Response.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'Engineering already has a head.',
              requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
            },
          },
          { status: 422 },
        ),
    });
    const engineering = await card('Engineering');
    await userEvent.click(
      within(engineering).getByRole('button', {
        name: 'Choose the Cautious candidate as head of Engineering',
      }),
    );
    expect((await within(engineering).findByRole('alert')).textContent).toBe(
      'Engineering already has a head.',
    );
  });

  it('sums up tasks and crew at the Overview and flags a head to choose', async () => {
    fakeFetch({
      [VIEW_PATH]: () => Response.json({ view: view() }),
      'GET /api/me': () => Response.json(profile()),
    });
    renderApp(`/galaxy/${GALAXY_ID}`, signedIn());
    expect(await screen.findByText('2 tasks running, 3 queued · 24 crew')).toBeDefined();
    expect(
      screen.getByText(
        'Engineering has no head: a Deputy runs it until you choose one of 2 candidates.',
      ),
    ).toBeDefined();
  });

  it('reads a head bio', async () => {
    setUp({
      [`GET /api/galaxies/${GALAXY_ID}/texts/head-bio%3Ahead-science`]: () =>
        Response.json({
          text: {
            slot: 'head-bio:head-science',
            text: 'Born on the vessel.\n\nDaring to a fault.',
            source: 'template',
            firstReadAt: NOW,
          },
        }),
    });
    const science = await card('Science');
    await userEvent.click(within(science).getByRole('button', { name: 'Read bio' }));
    const dialog = await screen.findByRole('dialog', { name: 'Head of Science' });
    expect(await within(dialog).findByText('Daring to a fault.')).toBeDefined();
  });
});
