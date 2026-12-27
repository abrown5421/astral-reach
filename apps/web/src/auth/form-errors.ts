// Turning API errors into form messages (AR-0054): field issues go to their fields, everything else
// is one message for the form.
import type { ApiError } from '../app/api-error';

export interface FormErrors {
  readonly form?: string;
  readonly fields: Readonly<Record<string, string>>;
}

export function asApiError(error: unknown): ApiError {
  const e = error as Partial<ApiError> | undefined;
  return {
    status: e?.status ?? 0,
    code: e?.code ?? 'UNEXPECTED',
    message: e?.message ?? 'Something went wrong. Try again.',
    ...(e?.requestId !== undefined ? { requestId: e.requestId } : {}),
    ...(e?.details !== undefined ? { details: e.details } : {}),
    ...(e?.retryAfterMs !== undefined ? { retryAfterMs: e.retryAfterMs } : {}),
  };
}

export function formErrors(error: unknown): FormErrors {
  const e = asApiError(error);
  const fields: Record<string, string> = {};
  const issues = (e.details as { issues?: { path?: unknown; message?: unknown }[] } | undefined)
    ?.issues;
  for (const issue of issues ?? []) {
    const path = Array.isArray(issue.path) ? issue.path.join('.') : String(issue.path ?? '');
    if (path !== '' && typeof issue.message === 'string' && fields[path] === undefined) {
      fields[path] = issue.message;
    }
  }
  if (Object.keys(fields).length > 0) return { fields };
  if (e.status === 0 || e.code === 'UNEXPECTED') {
    return {
      fields,
      form: `Astral Reach can't be reached right now. Try again in a moment.${e.requestId !== undefined ? ` (Request ${e.requestId})` : ''}`,
    };
  }
  return { fields, form: e.message };
}
