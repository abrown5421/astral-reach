// The API's error response (AR-0018). Every failure reaches the web app in this one shape, so the
// client can rely on `error.code` and quote `error.requestId` when reporting a problem.

import { z } from 'zod';

/** The header every API response carries with its request ID. */
export const REQUEST_ID_HEADER = 'X-Request-Id';

/** A request ID: the API generates one per request (a UUID). */
export const RequestIdSchema = z.string().regex(/^[0-9a-f-]{36}$/);

/** Error codes are SCREAMING_SNAKE_CASE, e.g. `NOT_FOUND`. */
export const ErrorCodeSchema = z.string().regex(/^[A-Z][A-Z0-9_]*$/);

/** One validation problem: where (a dotted path, empty for the whole input) and what. */
export const ErrorIssueSchema = z.strictObject({ path: z.string(), message: z.string() });
export type ErrorIssue = z.infer<typeof ErrorIssueSchema>;

/**
 * Optional structured details. `issues` lists validation problems; other keys are per error
 * (for example the stored version on a conflict). In local and test builds an unexpected error
 * also carries `internal` with its name, message and stack; production never does.
 */
export const ErrorDetailsSchema = z.looseObject({
  issues: z.array(ErrorIssueSchema).optional(),
});

export const ErrorBodySchema = z.strictObject({
  code: ErrorCodeSchema,
  message: z.string(),
  details: ErrorDetailsSchema.optional(),
  requestId: RequestIdSchema,
});

export const ErrorResponseSchema = z.strictObject({ error: ErrorBodySchema });
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export type ErrorBody = z.infer<typeof ErrorBodySchema>;
