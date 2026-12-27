// The not-found page (AR-0053).
import { Link } from 'react-router';
import { usePageTitle } from './page-title';
import { PATHS } from './paths';

export function NotFound() {
  usePageTitle('Page not found');
  return (
    <main>
      <h1>Page not found</h1>
      <p>There&apos;s nothing at this address.</p>
      <p>
        <Link to={PATHS.home}>Go to the start</Link>
      </p>
    </main>
  );
}
