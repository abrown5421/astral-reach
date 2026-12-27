import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ToastProvider } from '../ui';
import { sessionStarted } from '../auth/session';
import { makeStore } from './store';
import { fakeFetch, session } from './test-fetch';

function renderAt(path: string, store = makeStore()) {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>
    </Provider>,
  );
}

function answer(status: number, body: unknown) {
  return vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () =>
    Response.json(body, { status }),
  );
}

const unauthenticated = {
  error: {
    code: 'UNAUTHENTICATED',
    message: 'Sign in first.',
    requestId: '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f',
  },
};

describe('App', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reaches the API through /api and says nobody is signed in', async () => {
    const fetch = answer(401, unauthenticated);
    vi.stubGlobal('fetch', fetch);
    renderAt('/');
    expect(await screen.findByText('Connected to the API: not signed in.')).toBeDefined();
    const request = fetch.mock.calls[0]?.[0] as Request;
    expect(new URL(request.url).pathname).toBe('/api/me');
  });

  it('says signed in when the API answers', async () => {
    vi.stubGlobal('fetch', answer(200, { accountId: 'a' }));
    renderAt('/');
    expect(await screen.findByText('Connected to the API: signed in.')).toBeDefined();
  });

  it('says the API is unreachable when the answer is not in its shape', async () => {
    vi.stubGlobal('fetch', answer(502, 'Bad gateway'));
    renderAt('/');
    expect(await screen.findByText("The API can't be reached (502).")).toBeDefined();
  });

  it('shows the token reference page in dev builds', async () => {
    vi.stubGlobal('fetch', answer(401, unauthenticated));
    renderAt('/dev/tokens');
    expect(await screen.findByRole('heading', { name: 'Design tokens' })).toBeDefined();
    expect(screen.getAllByText(/^Pass \(/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Fail \(/)).toBeNull();
  });

  it('shows every component in the gallery in dev builds', async () => {
    vi.stubGlobal('fetch', answer(401, unauthenticated));
    renderAt('/dev/gallery');
    expect(await screen.findByRole('heading', { name: 'Component gallery' })).toBeDefined();
    const sections = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    for (const name of [
      'Button',
      'Fields',
      'Panel',
      'Tabs',
      'Confirm dialog',
      'Notice and Toast',
      'Table',
      'Game display widgets',
      'Loading, Empty and Error states',
    ]) {
      expect(sections).toContain(name);
    }
    expect(screen.getByRole('button', { name: 'Launching…' }).getAttribute('aria-busy')).toBe(
      'true',
    );
    expect(screen.getByRole('textbox', { name: 'Fleet name' }).getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(screen.getByRole('table', { name: 'Ore in the hold' })).toBeDefined();
    expect(screen.getByText('The hold is empty.')).toBeDefined();
  });

  it('goes to sign-in when the session ends, saying why', async () => {
    fakeFetch({
      'GET /api/me': () => Response.json(unauthenticated, { status: 401 }),
      'POST /api/auth/refresh': () => Response.json(unauthenticated, { status: 401 }),
    });
    const store = makeStore();
    store.dispatch(sessionStarted(session('stale')));
    renderAt('/', store);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    expect(screen.getByRole('status').textContent).toContain('Your session ended. Sign in again.');
  });

  it('shows a not-found page for unknown paths', () => {
    vi.stubGlobal('fetch', answer(401, unauthenticated));
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeDefined();
  });
});
