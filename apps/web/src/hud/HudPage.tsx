// The HUD for one galaxy (placeholder until AR-0056 builds the HUD frame).
import { Link, useParams } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';

export function HudPage() {
  const { galaxyId = '' } = useParams();
  usePageTitle(`Galaxy ${galaxyId}`);
  return (
    <main>
      <h1>Galaxy {galaxyId}</h1>
      <p>
        <Link to={PATHS.galaxies}>Back to my galaxies</Link>
      </p>
    </main>
  );
}
