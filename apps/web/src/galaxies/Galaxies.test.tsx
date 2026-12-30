// The galaxy screens (AR-0099): My galaxies, Begin Expedition, Join by code, and the invite codes
// Detail view in the HUD.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import {
  apiError,
  fakeFetch,
  GALAXY_ID,
  myGalaxies,
  myGalaxy,
  profile,
  session,
} from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';

const START = 1_767_225_600_000;
const VIEW_PATH = `GET /api/galaxies/${GALAXY_ID}/view`;
const INVITES_PATH = `/api/galaxies/${GALAXY_ID}/invites`;

function view() {
  return {
    galaxyId: GALAXY_ID,
    commanderId: 'commander-a',
    computedAt: START,
    gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
    texts: {},
    parts: {
      galaxy: { galaxyId: GALAXY_ID, createdAt: START, commanderCount: 1 },
      self: { id: 'commander-a', joinedAt: START, status: 'active', start: null },
    },
  };
}

const begun = () =>
  Response.json({ galaxyId: GALAXY_ID, commanderId: 'commander-a', view: view() }, { status: 201 });

function preview(overrides: Record<string, unknown> = {}) {
  return {
    galaxy: {
      galaxyId: GALAXY_ID,
      name: 'The Veil of Orrin',
      status: 'enrolling',
      commanderCount: 3,
      capacity: 25,
      alreadyIn: false,
      ...overrides,
    },
  };
}

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

const ME = { 'GET /api/me': () => Response.json(profile()) };

describe('My galaxies (AR-0099)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('offers Begin Expedition and Join by code to an account with no galaxies', async () => {
    fakeFetch({ ...ME, 'GET /api/galaxies': () => Response.json(myGalaxies([])) });
    renderApp('/galaxies', signedIn());
    expect(await screen.findByText('You have no Commanders yet.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Begin Expedition' }).getAttribute('href')).toBe(
      '/galaxies/begin',
    );
    expect(screen.getByRole('link', { name: 'Join by code' }).getAttribute('href')).toBe(
      '/galaxies/join',
    );
  });

  it("lists each galaxy's name, status and Commanders, linking into the HUD", async () => {
    fakeFetch({
      ...ME,
      'GET /api/galaxies': () =>
        Response.json(
          myGalaxies([
            myGalaxy(),
            myGalaxy({
              galaxyId: `galaxy-${'c'.repeat(32)}`,
              name: 'Hollow Reach',
              status: 'closed',
              commanderCount: 25,
            }),
          ]),
        ),
    });
    renderApp('/galaxies', signedIn());
    const table = await screen.findByRole('table', {
      name: 'Your galaxies, one Commander in each',
    });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .slice(0, 3)
          .map((c) => c.textContent),
      ),
    ).toEqual([
      ['The Veil of Orrin', 'Enrolling', '3'],
      ['Hollow Reach', 'Closed', '25'],
    ]);
    expect(
      within(table).getByRole('link', { name: 'The Veil of Orrin' }).getAttribute('href'),
    ).toBe(`/galaxy/${GALAXY_ID}`);
    expect(screen.getByRole('link', { name: 'Begin Expedition' })).toBeDefined();
  });
});

describe('Begin Expedition (AR-0099)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('explains what happens, begins, and opens the new galaxy', async () => {
    const api = fakeFetch({
      ...ME,
      'GET /api/expeditions/requirements': () => Response.json({ missing: [] }),
      'POST /api/expeditions': begun,
      [VIEW_PATH]: () => Response.json({ view: view() }),
    });
    renderApp('/galaxies/begin', signedIn());
    expect(
      await screen.findByRole('heading', { name: 'Begin Expedition', level: 1 }),
    ).toBeDefined();
    expect(document.title).toBe('Begin Expedition · Astral Reach');
    expect(screen.getByText(/Expedition Vessel, arrived in an Arrival System/)).toBeDefined();
    const button = screen.getByRole('button', { name: 'Begin Expedition' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    await userEvent.click(button);
    expect(await screen.findByRole('main', { name: 'Overview' })).toBeDefined();
    expect(api.to('POST', '/api/expeditions')).toHaveLength(1);
  });

  it('lists missing requirements with a way to fix each, and holds the button', async () => {
    fakeFetch({
      ...ME,
      'GET /api/expeditions/requirements': () =>
        Response.json({ missing: ['TERMS_OUTDATED', 'EMAIL_NOT_VERIFIED'] }),
    });
    renderApp('/galaxies/begin', signedIn());
    const list = await screen.findByRole('list', { name: 'Still needed' });
    const [terms, email] = within(list).getAllByRole('listitem');
    if (terms === undefined || email === undefined) throw new Error('Two requirements expected.');
    expect(within(terms).getByText('The Terms of Service have changed.')).toBeDefined();
    expect(within(terms).getByRole('button', { name: 'Review the Terms' })).toBeDefined();
    expect(within(email).getByText('Verify your email first.')).toBeDefined();
    expect(
      within(email).getByRole('link', { name: 'Go to your account' }).getAttribute('href'),
    ).toBe('/account');
    expect(screen.getByRole('button', { name: 'Begin Expedition' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('points a player already in the enrolling galaxy to joining by code', async () => {
    fakeFetch({
      ...ME,
      'GET /api/expeditions/requirements': () =>
        Response.json({ missing: ['ALREADY_IN_ENROLLING_GALAXY'] }),
    });
    renderApp('/galaxies/begin', signedIn());
    const list = await screen.findByRole('list', { name: 'Still needed' });
    expect(within(list).getByText(/A new galaxy opens when that one closes/)).toBeDefined();
    expect(within(list).getByRole('link', { name: 'Join by code' }).getAttribute('href')).toBe(
      '/galaxies/join',
    );
  });

  it('shows a refusal that arrives with the button press', async () => {
    fakeFetch({
      ...ME,
      'GET /api/expeditions/requirements': () => Response.json({ missing: [] }),
      'POST /api/expeditions': () =>
        apiError(409, 'CONFLICT', { reason: 'ALREADY_IN_ENROLLING_GALAXY' }),
    });
    renderApp('/galaxies/begin', signedIn());
    const button = await screen.findByRole('button', { name: 'Begin Expedition' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    await userEvent.click(button);
    expect(
      await screen.findByText("You already have a Commander in the galaxy that's enrolling."),
    ).toBeDefined();
  });
});

describe('Join by code (AR-0099)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('looks up the galaxy a code names, then joins it on confirming', async () => {
    const api = fakeFetch({
      ...ME,
      'POST /api/expeditions/join/preview': () => Response.json(preview()),
      'POST /api/expeditions/join': begun,
      [VIEW_PATH]: () => Response.json({ view: view() }),
    });
    renderApp('/galaxies/join', signedIn());
    expect(await screen.findByRole('heading', { name: 'Join by code' })).toBeDefined();
    await userEvent.type(screen.getByLabelText('Invite code', { exact: false }), 'abcde 23456');
    await userEvent.click(screen.getByRole('button', { name: 'Look up the galaxy' }));

    const galaxy = await screen.findByRole('region', { name: 'The Veil of Orrin' });
    expect(within(galaxy).getByText('Commanders').nextSibling?.textContent).toBe('3 of 25');
    expect(within(galaxy).getByText('Enrolling')).toBeDefined();
    expect(api.to('POST', '/api/expeditions/join')).toHaveLength(0);

    await userEvent.click(within(galaxy).getByRole('button', { name: 'Join this galaxy' }));
    expect(await screen.findByRole('main', { name: 'Overview' })).toBeDefined();
    const [joined] = api.to('POST', '/api/expeditions/join');
    expect(await joined?.json()).toEqual({ code: 'abcde 23456' });
  });

  it('asks for a code, and shows a bad one at the field', async () => {
    fakeFetch({
      ...ME,
      'POST /api/expeditions/join/preview': () =>
        apiError(404, 'NOT_FOUND', { reason: 'INVITE_INVALID' }),
    });
    renderApp('/galaxies/join', signedIn());
    const look = await screen.findByRole('button', { name: 'Look up the galaxy' });
    await userEvent.click(look);
    const field = screen.getByLabelText('Invite code', { exact: false });
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Enter the invite code your friend sent you.')).toBeDefined();
    await userEvent.type(field, 'ZZZZZ-ZZZZZ');
    await userEvent.click(look);
    expect(await screen.findByText('NOT_FOUND happened.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Join this galaxy' })).toBeNull();
  });

  it('offers no join for a closed galaxy or one the account is in', async () => {
    let answer = preview({ status: 'closed', commanderCount: 25 });
    fakeFetch({ ...ME, 'POST /api/expeditions/join/preview': () => Response.json(answer) });
    renderApp('/galaxies/join', signedIn());
    await userEvent.type(await screen.findByLabelText('Invite code', { exact: false }), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Look up the galaxy' }));
    expect(await screen.findByText('This galaxy is closed to new Commanders.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Join this galaxy' })).toBeNull();

    answer = preview({ alreadyIn: true });
    await userEvent.click(screen.getByRole('button', { name: 'Look up the galaxy' }));
    expect(await screen.findByText('You already have a Commander in this galaxy.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to it' }).getAttribute('href')).toBe(
      `/galaxy/${GALAXY_ID}`,
    );
  });

  it('explains a missing requirement the join was refused for', async () => {
    fakeFetch({
      ...ME,
      'POST /api/expeditions/join/preview': () => Response.json(preview()),
      'POST /api/expeditions/join': () =>
        apiError(403, 'NOT_ALLOWED', { reason: 'EMAIL_NOT_VERIFIED' }),
    });
    renderApp('/galaxies/join', signedIn());
    await userEvent.type(await screen.findByLabelText('Invite code', { exact: false }), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Look up the galaxy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Join this galaxy' }));
    expect(await screen.findByText('Verify your email first.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to your account' })).toBeDefined();
  });
});

describe('invite codes in the HUD (AR-0099)', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  const CODE = 'ABCDE-23456';
  const invite = (code: string) => ({ code, createdAt: START });

  it('creates, copies and revokes codes', async () => {
    let invites = [invite(CODE)];
    const api = fakeFetch({
      ...ME,
      [VIEW_PATH]: () => Response.json({ view: view() }),
      [`GET ${INVITES_PATH}`]: () => Response.json({ status: 'enrolling', cap: 3, invites }),
      [`POST ${INVITES_PATH}`]: () => {
        invites = [...invites, invite('FGHJK-34567')];
        return Response.json({ invite: invite('FGHJK-34567') }, { status: 201 });
      },
      [`DELETE ${INVITES_PATH}/${CODE}`]: () => {
        invites = invites.filter((i) => i.code !== CODE);
        return new Response(null, { status: 204 });
      },
    });
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderApp(`/galaxy/${GALAXY_ID}/bridge/invite-codes`, signedIn());

    const detail = await screen.findByRole('main', { name: 'Invite codes' });
    const list = await within(detail).findByRole('list', { name: 'Your invite codes' });
    expect(within(list).getByText(CODE)).toBeDefined();
    expect(within(detail).getByText(/You hold 1 of 3/)).toBeDefined();

    await userEvent.click(within(list).getByRole('button', { name: `Copy ${CODE}` }));
    expect(writeText).toHaveBeenCalledWith(CODE);
    expect(await screen.findByText(`Copied ${CODE}.`)).toBeDefined();

    await userEvent.click(within(detail).getByRole('button', { name: 'Create a code' }));
    expect(await within(detail).findByText('FGHJK-34567')).toBeDefined();
    expect(api.to('POST', INVITES_PATH)).toHaveLength(1);

    await userEvent.click(within(detail).getByRole('button', { name: `Revoke ${CODE}` }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Revoke this invite code?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(within(detail).queryByText(CODE)).toBeNull());
    expect(api.to('DELETE', `${INVITES_PATH}/${CODE}`)).toHaveLength(1);
  });

  it('holds the create button at the cap', async () => {
    fakeFetch({
      ...ME,
      [VIEW_PATH]: () => Response.json({ view: view() }),
      [`GET ${INVITES_PATH}`]: () =>
        Response.json({
          status: 'enrolling',
          cap: 2,
          invites: [invite(CODE), invite('FGHJK-34567')],
        }),
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge/invite-codes`, signedIn());
    const create = await screen.findByRole('button', { name: 'Create a code' });
    expect(create.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Revoke a code to make another.')).toBeDefined();
  });

  it('says codes no longer work once the galaxy is closed', async () => {
    fakeFetch({
      ...ME,
      [VIEW_PATH]: () => Response.json({ view: view() }),
      [`GET ${INVITES_PATH}`]: () => Response.json({ status: 'closed', cap: 3, invites: [] }),
    });
    renderApp(`/galaxy/${GALAXY_ID}/bridge/invite-codes`, signedIn());
    expect(await screen.findByText('This galaxy is closed to new Commanders.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Create a code' })).toBeNull();
  });
});
