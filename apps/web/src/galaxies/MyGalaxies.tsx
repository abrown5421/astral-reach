// "My galaxies" (AR-0053, AR-0099): the account's galaxies, newest first, with each one's name,
// status, Commander count and a link into the HUD; and the ways to a new one: Begin Expedition and
// Join by code.
import type { MyGalaxy } from '@astral-reach/sim';
import { Link } from 'react-router';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { ButtonLink, EmptyState, LoadingState, Table, type Column } from '../ui';
import { useMyGalaxiesQuery } from './expeditions-api';
import styles from './Galaxies.module.css';

const joined = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

const COLUMNS: readonly Column<MyGalaxy>[] = [
  {
    key: 'galaxy',
    header: 'Galaxy',
    cell: (g) => <Link to={PATHS.galaxy(g.galaxyId)}>{g.name}</Link>,
  },
  {
    key: 'status',
    header: 'Status',
    cell: (g) => (g.status === 'enrolling' ? 'Enrolling' : 'Closed'),
  },
  { key: 'commanders', header: 'Commanders', cell: (g) => g.commanderCount, numeric: true },
  { key: 'joined', header: 'Joined', cell: (g) => joined.format(g.joinedAt) },
];

function NewGalaxyLinks() {
  return (
    <div className={styles.actions}>
      <ButtonLink to={PATHS.beginExpedition} variant="primary">
        Begin Expedition
      </ButtonLink>
      <ButtonLink to={PATHS.joinGalaxy}>Join by code</ButtonLink>
    </div>
  );
}

export function MyGalaxies() {
  usePageTitle('My galaxies');
  const { data, error, isLoading, refetch } = useMyGalaxiesQuery(undefined);
  return (
    <div className={styles.page}>
      <h1>My galaxies</h1>
      {isLoading ? (
        <LoadingState label="Loading your galaxies…" />
      ) : error !== undefined ? (
        <ApiErrorState error={error} onRetry={() => void refetch()} />
      ) : data === undefined || data.galaxies.length === 0 ? (
        <EmptyState title="You have no Commanders yet.">
          <p>Begin an expedition, or join a friend&apos;s galaxy with their invite code.</p>
          <NewGalaxyLinks />
        </EmptyState>
      ) : (
        <>
          <Table
            caption="Your galaxies, one Commander in each"
            columns={COLUMNS}
            rows={data.galaxies}
            rowKey={(g) => g.galaxyId}
          />
          <NewGalaxyLinks />
        </>
      )}
    </div>
  );
}
