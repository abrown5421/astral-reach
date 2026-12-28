import {
  DEFAULT_INSIGNIA,
  INSIGNIA_PARTS,
  type InsigniaPart,
  type ProfileResponse,
} from '@astral-reach/sim';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../app/store';
import { apiError, fakeFetch, profile, session } from '../app/test-fetch';
import { renderApp } from '../app/test-render';
import { screenWidth } from '../app/test-screen';
import { sessionStarted } from '../auth/session';
import { ToastProvider } from '../ui';
import { colorName, InsigniaBuilder, sameInsignia } from './InsigniaBuilder';

function signedIn() {
  const store = makeStore();
  store.dispatch(sessionStarted(session('token-1')));
  return store;
}

const SAVED = { ...DEFAULT_INSIGNIA, frame: 'shield', symbol: 'comet' };

/** A profile endpoint that answers with whatever was last saved. */
function insigniaApi(start: unknown = null) {
  let insignia = start;
  return fakeFetch({
    'GET /api/me': () => Response.json(profile({ insignia })),
    'PUT /api/me/insignia': async (request) => {
      insignia = await request.json();
      return Response.json(profile({ insignia }));
    },
    'DELETE /api/me/insignia': () => {
      insignia = null;
      return Response.json(profile({ insignia }));
    },
  });
}

// The builder renders every part as a small Insignia; under a loaded test run the click-heavy
// tests need more than the default 5 s.
const SLOW = { timeout: 15_000 };

describe('the Insignia builder', () => {
  beforeEach(() => screenWidth(false));
  afterEach(() => vi.unstubAllGlobals());

  it('builds and saves an Insignia, which the account menu then shows', SLOW, async () => {
    const api = insigniaApi();
    renderApp('/account', signedIn());
    const panel = await screen.findByRole('region', { name: 'Insignia' });
    expect(within(panel).getByText('Others see your initials.')).toBeDefined();
    expect(within(panel).queryByRole('button', { name: 'Use initials' })).toBeNull();

    await userEvent.click(within(panel).getByRole('radio', { name: /Shield/ }));
    await userEvent.click(within(panel).getByRole('tab', { name: 'Symbol' }));
    await userEvent.click(within(panel).getByRole('radio', { name: /Comet/ }));
    await userEvent.click(within(panel).getByRole('tab', { name: 'Colors' }));
    const edge = within(panel).getByRole('group', { name: /Edge color/ });
    await userEvent.click(within(edge).getByRole('radio', { name: 'Nutrillium charged' }));
    expect(within(panel).getByText('Shield frame, Plain field, Comet symbol')).toBeDefined();
    expect(within(panel).getByText('Not saved yet: others see your initials.')).toBeDefined();

    await userEvent.click(within(panel).getByRole('button', { name: 'Save Insignia' }));
    expect(await screen.findByText('Insignia saved.')).toBeDefined();
    expect(await api.to('PUT', '/api/me/insignia')[0]?.json()).toEqual({
      ...DEFAULT_INSIGNIA,
      frame: 'shield',
      symbol: 'comet',
      colors: { ...DEFAULT_INSIGNIA.colors, edge: 'nutrillium-charged' },
    });
    expect(await within(panel).findByText('Saved.')).toBeDefined();
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    await waitFor(() =>
      expect(trigger.querySelector('svg')?.getAttribute('data-frame')).toBe('shield'),
    );
  });

  it('loads the saved Insignia, undoes changes and returns to initials', SLOW, async () => {
    const api = insigniaApi(SAVED);
    renderApp('/account', signedIn());
    const panel = await screen.findByRole('region', { name: 'Insignia' });
    expect((within(panel).getByRole('radio', { name: /Shield/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(within(panel).getByText('Saved.')).toBeDefined();
    expect(
      within(panel).getByRole('button', { name: 'Save Insignia' }).hasAttribute('disabled'),
    ).toBe(true);

    await userEvent.click(within(panel).getByRole('radio', { name: /Hexagon/ }));
    expect(within(panel).getByText('Unsaved changes.')).toBeDefined();
    expect(within(panel).queryByRole('button', { name: 'Undo changes' })).toBeNull();

    await userEvent.click(within(panel).getByRole('button', { name: 'Use initials' }));
    expect(await screen.findByText('Back to your initials.')).toBeDefined();
    expect(api.to('DELETE', '/api/me/insignia')).toHaveLength(1);
    expect(await within(panel).findByText('Others see your initials.')).toBeDefined();
  });

  it('moves through a picker with the arrow keys', async () => {
    insigniaApi();
    renderApp('/account', signedIn());
    const panel = await screen.findByRole('region', { name: 'Insignia' });
    const disc = within(panel).getByRole('radio', { name: /^Disc/ });
    disc.focus();
    await userEvent.keyboard('{ArrowRight}');
    const next = within(panel).getByRole('radio', { name: /Shield/ }) as HTMLInputElement;
    expect(next.checked).toBe(true);
    expect(document.activeElement).toBe(next);
  });

  it('shows the problem when the API refuses', async () => {
    fakeFetch({
      'GET /api/me': () => Response.json(profile()),
      'PUT /api/me/insignia': () =>
        apiError(400, 'VALIDATION', {
          issues: [{ path: 'symbol', message: "There's no symbol part called castle." }],
        }),
    });
    renderApp('/account', signedIn());
    const panel = await screen.findByRole('region', { name: 'Insignia' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Save Insignia' }));
    expect(await within(panel).findByText(/no symbol part called castle/)).toBeDefined();
  });

  it(
    'drops unsaved changes on leaving, without asking, and keeps the saved one',
    SLOW,
    async () => {
      const api = insigniaApi(SAVED);
      renderApp('/account', signedIn());
      const panel = await screen.findByRole('region', { name: 'Insignia' });
      await userEvent.click(within(panel).getByRole('radio', { name: /Hexagon/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
      await userEvent.click(
        within(screen.getByRole('dialog', { name: 'Account menu' })).getByRole('link', {
          name: 'My galaxies',
        }),
      );
      await waitFor(() => expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull());
      expect(screen.queryByRole('alertdialog')).toBeNull();

      await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
      await userEvent.click(
        within(screen.getByRole('dialog', { name: 'Account menu' })).getByRole('link', {
          name: 'Account',
        }),
      );
      const again = await screen.findByRole('region', { name: 'Insignia' });
      expect(
        (within(again).getByRole('radio', { name: /Shield/ }) as HTMLInputElement).checked,
      ).toBe(true);
      expect(api.to('PUT', '/api/me/insignia')).toHaveLength(0);
    },
  );

  it('opens the starter parts and locks the rest with a corner lock (0121)', async () => {
    insigniaApi();
    renderApp('/account', signedIn());
    const panel = await screen.findByRole('region', { name: 'Insignia' });
    const open = (name: RegExp) =>
      !(within(panel).getByRole('radio', { name }) as HTMLInputElement).disabled;
    expect([/^Disc/, /Shield/, /Hexagon/].map(open)).toEqual([true, true, true]);
    expect(open(/Octagon/)).toBe(false);
    const octagon = within(panel)
      .getByRole('radio', { name: /Octagon/ })
      .closest('label');
    expect(octagon?.getAttribute('title')).toBe(
      'Octagon: locked. Reach Outpost (milestone 6) with any Commander.',
    );
    expect(octagon?.querySelector('[data-testid="part-lock"]')).not.toBeNull();
    expect(within(panel).getAllByTestId('part-lock')).toHaveLength(4);
  });

  it('shows earned parts locked with how to earn them, and hides store parts', async () => {
    const catalog: InsigniaPart[] = [
      ...INSIGNIA_PARTS,
      {
        id: 'laurel',
        layer: 'frame',
        name: 'Laurel',
        source: { kind: 'earned', unlock: 'first-colony', how: 'Found your first colony.' },
      },
      { id: 'gilded', layer: 'frame', name: 'Gilded', source: { kind: 'store' } },
    ];
    const view = (unlocks: string[]) => {
      const data = profile({ insigniaUnlocks: unlocks }) as ProfileResponse;
      return render(
        <Provider store={signedIn()}>
          <MemoryRouter>
            <ToastProvider>
              <InsigniaBuilder profile={data} catalog={catalog} />
            </ToastProvider>
          </MemoryRouter>
        </Provider>,
      );
    };
    const locked = view([]);
    const laurel = screen.getByRole('radio', { name: /Laurel/ }) as HTMLInputElement;
    expect(laurel.disabled).toBe(true);
    expect(screen.getByText('Locked: Found your first colony.')).toBeDefined();
    expect(screen.queryByRole('radio', { name: /Gilded/ })).toBeNull();
    locked.unmount();

    view(['first-colony']);
    expect((screen.getByRole('radio', { name: /Laurel/ }) as HTMLInputElement).disabled).toBe(
      false,
    );
    expect(screen.queryByText('Locked: Found your first colony.')).toBeNull();
  });

  it('names colors and compares Insignia', () => {
    expect(colorName('gold-300')).toBe('Gold 300');
    expect(colorName('signal-success-dark')).toBe('Signal success dark');
    expect(sameInsignia(DEFAULT_INSIGNIA, { ...DEFAULT_INSIGNIA })).toBe(true);
    expect(sameInsignia(DEFAULT_INSIGNIA, SAVED)).toBe(false);
    expect(
      sameInsignia(DEFAULT_INSIGNIA, {
        ...DEFAULT_INSIGNIA,
        colors: { ...DEFAULT_INSIGNIA.colors, edge: 'steel-50' },
      }),
    ).toBe(false);
  });
});
