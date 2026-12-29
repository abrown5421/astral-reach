// Error responses (AR-0013, AR-0018). Every failure is sent in the contract's one shape
// (`ErrorResponseSchema` in packages/sim): code, message, optional details and the request ID.
//
// Routes throw an ApiError (or return a typed result that maps to one); the error handler sends
// it. Typed failures from the sim and the stores map to HTTP statuses here, in one table.
// Anything unexpected is logged with its stack and answered with a generic 500; outside local and
// test the response never carries a stack trace or an internal message.

import {
  ErrorResponseSchema,
  type ErrorBody,
  type ErrorIssue,
  type ErrorResponse,
  type Rejection,
  type RejectionCode,
} from '@astral-reach/sim';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { DocumentValidationError } from '../database/collection.js';
import type { AppEnv } from '../settings.js';
import type { GalaxyStoreError } from '../stores/galaxies.js';
import { requestContext } from './request-context.js';

export { ErrorResponseSchema, type ErrorResponse };

/** The HTTP status for every error code the API sends. */
export const ERROR_STATUS = {
  // The request itself is wrong.
  VALIDATION: 400,
  INVALID_JSON: 400,
  UNKNOWN_COMMAND: 400,
  // Who may do it.
  UNAUTHENTICATED: 401,
  NOT_ALLOWED: 403,
  ORIGIN_NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  // Concurrency: the galaxy changed and retries ran out, or it already exists.
  CONFLICT: 409,
  ALREADY_EXISTS: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_ENCODING: 415,
  // A game rule refused the command.
  RULE_REJECTED: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const satisfies Record<string, number>;
export type ApiErrorCode = keyof typeof ERROR_STATUS;

type Details = NonNullable<ErrorBody['details']>;

/**
 * An error a route throws to send a response. Server errors (5xx) keep their message internal:
 * clients see a generic message, and only local and test builds show the real one.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: Details | undefined;

  constructor(code: ApiErrorCode, message: string, details?: Details, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.code = code;
    this.status = ERROR_STATUS[code];
    this.details = details;
  }
}

/** Zod issues as contract issues: dotted paths and messages, never the input values. */
export function toIssues(issues: readonly z.core.$ZodIssue[]): ErrorIssue[] {
  return issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

/** A 400 for input that failed its schema. */
export function validationError(error: z.ZodError, message = 'The request is invalid.'): ApiError {
  return new ApiError('VALIDATION', message, { issues: toIssues(error.issues) });
}

/** How each sim rejection maps to an API error. */
const REJECTION_CODES: Record<RejectionCode, ApiErrorCode> = {
  VALIDATION: 'VALIDATION',
  UNKNOWN_COMMAND: 'UNKNOWN_COMMAND',
  NOT_ALLOWED: 'NOT_ALLOWED',
  NOT_FOUND: 'NOT_FOUND',
  // The command doesn't fit the galaxy as it is, or clashes with it: a game rule said no.
  INVALID_CONTEXT: 'RULE_REJECTED',
  CONFLICT: 'RULE_REJECTED',
  // A handler threw: a bug, not the player's fault.
  HANDLER_ERROR: 'INTERNAL',
};

export function rejectionError(rejection: Rejection): ApiError {
  const code = REJECTION_CODES[rejection.code];
  const details: Details = { rejection: rejection.code };
  if (rejection.issues !== undefined) details.issues = toIssues(rejection.issues);
  return new ApiError(code, rejection.message, details);
}

export function storeError(error: GalaxyStoreError): ApiError {
  switch (error.code) {
    case 'NOT_FOUND':
      return new ApiError('NOT_FOUND', 'No such galaxy.', { galaxyId: error.galaxyId });
    case 'ALREADY_EXISTS':
      return new ApiError('ALREADY_EXISTS', 'That galaxy already exists.', {
        galaxyId: error.galaxyId,
      });
    case 'ENROLLING_EXISTS':
      return new ApiError('CONFLICT', 'Another galaxy is already enrolling. Try again.', {
        galaxyId: error.galaxyId,
      });
    case 'CONFLICT':
      return new ApiError(
        'CONFLICT',
        'The galaxy changed while this request was being handled. Try again.',
        { galaxyId: error.galaxyId },
      );
    case 'GENERATOR_VERSION_CHANGED':
      return new ApiError(
        'INTERNAL',
        `A save tried to change galaxy ${error.galaxyId}'s generator version.`,
      );
  }
}

const GENERIC_MESSAGE = 'Something went wrong.';

/** Whether responses may show internal messages and stacks. */
export function showsInternals(appEnv: AppEnv): boolean {
  return appEnv === 'local' || appEnv === 'test';
}

export function sendError(
  res: Response,
  code: ApiErrorCode,
  message: string,
  details?: Details,
): void {
  const body: ErrorResponse = {
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
      requestId: requestContext(res).requestId,
    },
  };
  res.status(ERROR_STATUS[code]).json(body);
}

/** Answers any request no route handled. */
export const notFound: RequestHandler = (req, res) => {
  sendError(res, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`);
};

/** The body parser's errors carry a `type`; map the ones a client can cause. */
const BodyErrorSchema = z.object({ type: z.string() });
const BODY_ERRORS: Record<string, [ApiErrorCode, string]> = {
  'entity.too.large': ['PAYLOAD_TOO_LARGE', 'The request body is too large.'],
  'entity.parse.failed': ['INVALID_JSON', 'The request body is not valid JSON.'],
  'encoding.unsupported': ['UNSUPPORTED_ENCODING', 'The request body encoding is not supported.'],
  'charset.unsupported': ['UNSUPPORTED_ENCODING', 'The request body charset is not supported.'],
};

function internalDetails(error: unknown): Details {
  const internal =
    error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack ?? '' }
      : { name: 'NonError', message: String(error), stack: '' };
  return { internal };
}

export function errorHandler(appEnv: AppEnv): ErrorRequestHandler {
  const internals = showsInternals(appEnv);
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const { logger } = requestContext(res);

    if (error instanceof ApiError && error.status < 500) {
      sendError(res, error.code, error.message, error.details);
      return;
    }
    const body = BodyErrorSchema.safeParse(error);
    const bodyError = body.success ? BODY_ERRORS[body.data.type] : undefined;
    if (bodyError !== undefined) {
      sendError(res, bodyError[0], bodyError[1]);
      return;
    }

    // A server error: log everything, answer with as little as the environment allows.
    const code: ApiErrorCode = error instanceof ApiError ? error.code : 'INTERNAL';
    const what =
      error instanceof DocumentValidationError
        ? 'Invalid stored document'
        : error instanceof ApiError
          ? 'Server error'
          : 'Unhandled error';
    logger.error(what, { error });
    sendError(res, code, GENERIC_MESSAGE, internals ? internalDetails(error) : undefined);
  };
}
