// Response checks (AR-0052): in development builds, key responses are parsed with their Zod schema
// so a mismatch between the API and the web app shows up at once, as an `INVALID_RESPONSE` error.
// Production builds trust the API and skip the work.
import type { z } from 'zod';
import { settings } from '../settings';
import { INVALID_RESPONSE, type ApiError } from './api-error';

export type Checked<T> = { readonly data: T } | { readonly error: ApiError };

export function checkResponse<Schema extends z.ZodType>(
  what: string,
  schema: Schema,
  response: unknown,
  check: boolean = settings.devBuild,
): Checked<z.output<Schema>> {
  if (!check) return { data: response as z.output<Schema> };
  const parsed = schema.safeParse(response);
  if (parsed.success) return { data: parsed.data };
  const issues = parsed.error.issues
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
  return {
    error: {
      status: 200,
      code: INVALID_RESPONSE,
      message: `${what} doesn't match its schema: ${issues}`,
    },
  };
}
