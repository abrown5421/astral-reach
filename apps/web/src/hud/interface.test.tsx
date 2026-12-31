import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { fakeFetch, GALAXY_ID, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { mergeInterfaces, panelVisible } from './interface';
import type { PanelDefinition } from './panels';

const START = 1_767_225_600_000;
const MEMORY = `astral-reach:interface:${GALAXY_ID}:commander-a`;

function view(ui: { stage: string; unlocks: string[] }) {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START + 3_600_000,
    gameDate: { year: 1, month: 1, day: 16, hour: 5, dayOfYear: 16 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
      interface: ui,
      devNotes: { notes: [], pendingTimers: [] },
    },
  };
}

function open(ui: { stage: string; unlocks: string[] }, path = `/galaxy/${GALAXY_ID}`) {
  fakeFetch({
    [`GET /api/galaxies/${GALAXY_ID}/view`]: () => Response.json({ view: view(ui) }),
    'GET /api/me': () => Response.json(profile()),
  });
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return renderApp(path, store);
}

async function navNames() {
  const nav = await screen.findByRole('navigation', { name: 'Panels' });
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('interface stages and unlocks', () => {
  beforeEach(() => {
    screenWidth(false);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('hides locked panels and shows the interface stage', async () => {
    open({ stage: 'vessel', unlocks: [] });
    expect(await navNames()).toEqual([
      'Overview0',
      'Bridge1',
      'System2',
      'Departments3',
      'Milestones4',
      'Favor5',
      'Nutrillium6',
      'Refinery7',
      'Cargo8',
      'Manifest9',
      'Medical',
    ]);
    expect(screen.getByText('Interface stage').nextSibling?.textContent).toBe('Vessel');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('announces a newly unlocked panel once, then lists it', async () => {
    const first = open({ stage: 'vessel', unlocks: ['dev-panel'] });
    const dialog = await screen.findByRole('dialog', { name: 'New panel: Dev panel' });
    expect(within(dialog).getByText(/A stand-in panel for trying unlocks/)).toBeDefined();
    expect(await navNames()).toEqual([
      'Overview0',
      'Bridge1',
      'System2',
      'Departments3',
      'Milestones4',
      'Favor5',
      'Nutrillium6',
      'Refinery7',
      'Cargo8',
      'Manifest9',
      'Medical',
      'Dev panel',
    ]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    first.unmount();

    open({ stage: 'vessel', unlocks: ['dev-panel'] });
    expect(await navNames()).toEqual([
      'Overview0',
      'Bridge1',
      'System2',
      'Departments3',
      'Milestones4',
      'Favor5',
      'Nutrillium6',
      'Refinery7',
      'Cargo8',
      'Manifest9',
      'Medical',
      'Dev panel',
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps unlocked panels even when a later view leaves them out', async () => {
    localStorage.setItem(MEMORY, JSON.stringify({ stage: 'home-system', unlocks: ['dev-panel'] }));
    open({ stage: 'vessel', unlocks: [] });
    expect(await navNames()).toEqual([
      'Overview0',
      'Bridge1',
      'System2',
      'Departments3',
      'Milestones4',
      'Favor5',
      'Nutrillium6',
      'Refinery7',
      'Cargo8',
      'Manifest9',
      'Medical',
      'Dev panel',
    ]);
    expect(screen.getByText('Interface stage').nextSibling?.textContent).toBe('Home System');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('announces a new interface stage with the glossary name', async () => {
    open({ stage: 'home-system', unlocks: [] });
    const dialog = await screen.findByRole('dialog', { name: 'Home System stage reached' });
    expect(within(dialog).getByText(/Your home world/)).toBeDefined();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(JSON.parse(localStorage.getItem(MEMORY) ?? '{}')).toEqual({
      stage: 'home-system',
      unlocks: [],
    });
  });

  it('says a panel is locked when its URL is opened before it unlocks', async () => {
    open({ stage: 'vessel', unlocks: [] }, `/galaxy/${GALAXY_ID}/dev-panel`);
    expect(await screen.findByText("This panel isn't unlocked yet.")).toBeDefined();
    expect(document.title).toBe('Locked panel · Galaxy · Astral Reach');
  });

  it('remembers unlock keys with no panel yet without announcing them', async () => {
    open({ stage: 'vessel', unlocks: ['future-thing'] });
    await navNames();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(JSON.parse(localStorage.getItem(MEMORY) ?? '{}')).toEqual({
      stage: 'vessel',
      unlocks: ['future-thing'],
    });
  });

  it('shows a panel only once its stage is reached and its key held', () => {
    const fleets = { stage: 'sector', unlock: 'fleets' } as PanelDefinition;
    expect(panelVisible(fleets, { stage: 'home-system', unlocks: ['fleets'] })).toBe(false);
    expect(panelVisible(fleets, { stage: 'galactic', unlocks: [] })).toBe(false);
    expect(panelVisible(fleets, { stage: 'sector', unlocks: ['fleets'] })).toBe(true);
    expect(
      mergeInterfaces(
        { stage: 'sector', unlocks: ['a'] },
        { stage: 'vessel', unlocks: ['b', 'a'] },
      ),
    ).toEqual({ stage: 'sector', unlocks: ['a', 'b'] });
  });
});
