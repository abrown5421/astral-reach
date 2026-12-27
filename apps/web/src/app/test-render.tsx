// Renders the whole app at a path, with a fresh store unless one is given (tests only).
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { ToastProvider } from '../ui';
import { App } from './App';
import { makeStore, type AppStore } from './store';

export function renderApp(path: string, store: AppStore = makeStore()) {
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>
    </Provider>,
  );
  return { ...result, store };
}
