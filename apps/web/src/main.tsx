// apps/web: the browser client (AR-0048). It shows views and sends commands; it never runs the sim
// to change state (CLAUDE.md architecture rule 3).
// First, before any module builds a Zod schema: no eval under the content security policy.
import './zod-config';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router';
import { App } from './app/App';
import { makeStore } from './app/store';
import { restoreSession } from './auth/restore';
import { installSoundUnlock } from './sound';
import { ToastProvider } from './ui';
import './styles/global.css';

const root = document.getElementById('root');
if (root === null) throw new Error('No #root element in index.html.');

const store = makeStore();
// Get a new access token from the refresh cookie, so a reload keeps the player signed in.
void restoreSession(store);
// Browsers keep audio locked until the first click or key press (0122).
installSoundUnlock();

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
