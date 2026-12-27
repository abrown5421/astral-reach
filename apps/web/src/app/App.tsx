// The app's routes (AR-0048). Screens arrive with later E05 tickets, each in its area's folder.
import { Route, Routes } from 'react-router';
import { Home } from '../home/Home';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function NotFound() {
  return (
    <main>
      <h1>Page not found</h1>
    </main>
  );
}
