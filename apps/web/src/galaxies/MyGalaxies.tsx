// "My galaxies" (AR-0053): the account's Commanders and their galaxies, from the profile
// (AR-0035). Joining a galaxy arrives with E09.
import type { AccountCommander } from '@astral-reach/sim';
import { Link } from 'react-router';
import { useProfileQuery } from '../account/profile-api';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { EmptyState, LoadingState, Table, type Column } from '../ui';

const joined = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

const COLUMNS: readonly Column<AccountCommander>[] = [
  {
    key: 'galaxy',
    header: 'Galaxy',
    cell: (c) => <Link to={PATHS.galaxy(c.galaxyId)}>{c.galaxyId}</Link>,
  },
  { key: 'commander', header: 'Commander', cell: (c) => c.commanderId },
  { key: 'joined', header: 'Joined', cell: (c) => joined.format(c.joinedAt) },
];

export function MyGalaxies() {
  usePageTitle('My galaxies');
  const { data, error, isLoading, refetch } = useProfileQuery(undefined);
  return (
    <>
      <h1>My galaxies</h1>
      {isLoading ? (
        <LoadingState label="Loading your galaxies…" />
      ) : error !== undefined ? (
        <ApiErrorState error={error} onRetry={() => void refetch()} />
      ) : data === undefined || data.commanders.length === 0 ? (
        <EmptyState title="You have no Commanders yet.">
          <p>Joining a galaxy arrives in a later update.</p>
        </EmptyState>
      ) : (
        <Table
          caption="Your Commanders, one per galaxy"
          columns={COLUMNS}
          rows={data.commanders}
          rowKey={(c) => c.galaxyId}
        />
      )}
    </>
  );
}
