// apps/web: the browser client (AR-0048). It shows views and sends commands; it never runs the sim
// to change state (CLAUDE.md architecture rule 3).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router';
import { App } from './app/App';
import { makeStore } from './app/store';
import { ToastProvider } from './ui';
import './styles/global.css';

const root = document.getElementById('root');
if (root === null) throw new Error('No #root element in index.html.');

createRoot(root).render(
  <StrictMode>
    <Provider store={makeStore()}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
