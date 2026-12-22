// JSON error responses (AR-0013). Every error the API sends has the same shape, so clients can
// rely on `error.code`. Unexpected errors are logged and answered with a generic 500 that leaks
// nothing about the cause.

import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { z } from 'zod';

export const ErrorResponseSchema = z.strictObject({
  error: z.strictObject({ code: z.string(), message: z.string() }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export function sendError(res: Response, status: number, code: string, message: string): void {
  const body: ErrorResponse = { error: { code, message } };
  res.status(status).json(body);
}

/** Answers any request no route handled. */
export const notFound: RequestHandler = (req, res) => {
  sendError(res, 404, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`);
};

/** The body parser's errors carry a `type`; map the ones a client can cause. */
const BodyErrorSchema = z.object({ type: z.string() });

export function errorHandler(log: (message: string, error: unknown) => void): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const body = BodyErrorSchema.safeParse(error);
    if (body.success && body.data.type === 'entity.too.large') {
      sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
      return;
    }
    if (body.success && body.data.type === 'entity.parse.failed') {
      sendError(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.');
      return;
    }
    if (body.success && body.data.type === 'encoding.unsupported') {
      sendError(res, 415, 'UNSUPPORTED_ENCODING', 'The request body encoding is not supported.');
      return;
    }
    log('Unhandled error', error);
    sendError(res, 500, 'INTERNAL', 'Something went wrong.');
  };
}
