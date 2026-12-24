// API errors (AR-0052): every failed request reaches the app as one `ApiError`. Answers in the
// API's own error format (AR-0018, parsed with the shared schema) keep their code, message, details
// and request ID. Anything else (a network failure, a proxy's error page, a response that isn't
// what the schema says) becomes `UNEXPECTED`, with the request ID from the response header when
// there is one, so the player can quote it.
import { ErrorResponseSchema, REQUEST_ID_HEADER, type ErrorDetailsSchema } from '@astral-reach/sim';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { z } from 'zod';

export interface ApiError {
  /** The HTTP status, or 0 when no answer came back. */
  readonly status: number;
  readonly code: string;
  readonly message: string;
  readonly requestId?: string;
  readonly details?: z.infer<typeof ErrorDetailsSchema>;
}

export const UNEXPECTED = 'UNEXPECTED';
export const INVALID_RESPONSE = 'INVALID_RESPONSE';

export function toApiError(error: FetchBaseQueryError, response?: Response): ApiError {
  const headerId = response?.headers.get(REQUEST_ID_HEADER) ?? undefined;
  const withId = (e: Omit<ApiError, 'requestId'>): ApiError =>
    headerId === undefined ? e : { ...e, requestId: headerId };
  if (typeof error.status === 'number') {
    const parsed = ErrorResponseSchema.safeParse(error.data);
    if (parsed.success) {
      const { code, message, requestId, details } = parsed.data.error;
      return details === undefined
        ? { status: error.status, code, message, requestId }
        : { status: error.status, code, message, requestId, details };
    }
    return withId({
      status: error.status,
      code: UNEXPECTED,
      message: `The server answered ${error.status}.`,
    });
  }
  if (error.status === 'PARSING_ERROR') {
    return withId({
      status: error.originalStatus,
      code: UNEXPECTED,
      message: `The server answered ${error.originalStatus} in an unexpected format.`,
    });
  }
  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
    return {
      status: 0,
      code: UNEXPECTED,
      message: "Can't reach the server. Check the connection and try again.",
    };
  }
  return withId({ status: 0, code: UNEXPECTED, message: String(error.error) });
}

/** True for errors the player can't act on: show the request ID with them. */
export function isUnexpected(error: ApiError): boolean {
  return error.code === UNEXPECTED || error.code === INVALID_RESPONSE || error.status >= 500;
}
