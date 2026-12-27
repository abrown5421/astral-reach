// The account (placeholder until AR-0055 builds the account screens): who is signed in.
import { useProfileQuery } from './profile-api';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { LoadingState } from '../ui';

export function AccountPage() {
  usePageTitle('Account');
  const { data, error, isLoading, refetch } = useProfileQuery(undefined);
  return (
    <>
      <h1>Account</h1>
      {isLoading ? (
        <LoadingState />
      ) : error !== undefined ? (
        <ApiErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <dl>
          <dt>Display name</dt>
          <dd>{data?.displayName ?? 'Not set'}</dd>
          <dt>Email</dt>
          <dd>{data?.email ?? 'None'}</dd>
        </dl>
      )}
    </>
  );
}
