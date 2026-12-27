// An API error as an ErrorState (AR-0053): its message, its request ID and a retry.
import { ErrorState } from '../ui';
import type { ApiError } from './api-error';

export function ApiErrorState({
  error,
  onRetry,
}: {
  readonly error: unknown;
  readonly onRetry?: () => void;
}) {
  const apiError = error as Partial<ApiError> | undefined;
  return (
    <ErrorState
      message={apiError?.message ?? 'Something went wrong.'}
      {...(apiError?.requestId !== undefined ? { requestId: apiError.requestId } : {})}
      {...(onRetry !== undefined ? { onRetry } : {})}
    />
  );
}
