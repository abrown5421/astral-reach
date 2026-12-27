import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { makeStore } from '../app/store';
import { returnPath } from '../app/paths';
import { RequireSession } from './RequireSession';
import { sessionEnded } from './session';

function WhereFrom() {
  const location = useLocation();
  return <p>Return to {returnPath(location.state)}</p>;
}

describe('RequireSession', () => {
  it('sends a signed-out player to sign-in, remembering the page, query and hash', () => {
    const store = makeStore();
    store.dispatch(sessionEnded('none'));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/galaxy/g-1?panel=bridge#feed']}>
          <Routes>
            <Route element={<RequireSession />}>
              <Route path="/galaxy/:id" element={<p>HUD</p>} />
            </Route>
            <Route path="/sign-in" element={<WhereFrom />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Return to /galaxy/g-1?panel=bridge#feed')).toBeDefined();
  });
});
