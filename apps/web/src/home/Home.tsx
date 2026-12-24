// The shell's placeholder home (AR-0048) until the sign-in screens and HUD arrive (E05).
import { useApiStatusQuery } from './api-status';

export function Home() {
  const { data, isLoading } = useApiStatusQuery(undefined);
  return (
    <main>
      <h1>Astral Reach</h1>
      <p role="status">{isLoading || data === undefined ? 'Checking the API…' : describe(data)}</p>
    </main>
  );
}

function describe(status: NonNullable<ReturnType<typeof useApiStatusQuery>['data']>): string {
  if (!status.reached) return `The API can't be reached (${status.detail}).`;
  return status.signedIn
    ? 'Connected to the API: signed in.'
    : 'Connected to the API: not signed in.';
}
