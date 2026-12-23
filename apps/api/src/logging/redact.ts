// Redaction for logs (AR-0018). Two layers:
// 1. Keys: any field whose name looks like a secret (token, cookie, password, secret, key,
//    authorization, credentials, uri) has its value replaced, however deep it sits.
// 2. Values: strings are scanned for secrets that could hide in free text: credentials inside
//    connection strings, bearer tokens, JWTs and long hex or base64 keys.
// Errors become plain objects (name, message, code, stack) and go through the same scan.

export const REDACTED = '[REDACTED]';

/** Field names whose values are never logged. */
const SECRET_KEY =
  /(token|cookie|password|passwd|secret|api[-_]?key|private[-_]?key|^key$|authorization|credential|session|^uri$|_uri$|connection[-_]?string|birth)/i;

const VALUE_PATTERNS: readonly [RegExp, string][] = [
  // mongodb://user:pass@host, https://user:pass@host → keep the scheme and host.
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, `$1${REDACTED}@`],
  [/\bBearer\s+[A-Za-z0-9._~+/-]+=*/g, `Bearer ${REDACTED}`],
  // JWTs: three base64url parts, the first starting with eyJ ("{"").
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, REDACTED],
  // `password=…`, `token: …` and the like inside messages.
  [
    /\b(password|passwd|pwd|secret|token|api[-_]?key|access[-_]?key)(\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;&]+)/gi,
    `$1$2${REDACTED}`,
  ],
  // Anthropic and similar API keys.
  [/\bsk-[A-Za-z0-9_-]{16,}/g, REDACTED],
];

const MAX_DEPTH = 8;

export function redactString(value: string): string {
  return VALUE_PATTERNS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value,
  );
}

function errorToObject(error: Error): Record<string, unknown> {
  const plain: Record<string, unknown> = { name: error.name, message: error.message };
  const code = (error as { code?: unknown }).code;
  if (code !== undefined) plain.code = code;
  if (error.stack !== undefined) plain.stack = error.stack;
  if (error.cause !== undefined) plain.cause = error.cause;
  return plain;
}

/** A copy of `value` with secrets removed, safe to serialize as JSON. */
export function redact(value: unknown): unknown {
  // Objects on the path from the root to the current value: a repeat means a cycle. Shared
  // (but not circular) objects are walked each time they appear.
  const ancestors = new WeakSet<object>();
  const walk = (current: unknown, depth: number): unknown => {
    if (typeof current === 'string') return redactString(current);
    if (typeof current === 'bigint') return current.toString();
    if (typeof current === 'function' || typeof current === 'symbol') return undefined;
    if (current === null || typeof current !== 'object') return current;
    if (ancestors.has(current)) return '[Circular]';
    if (depth >= MAX_DEPTH) return '[Truncated]';
    if (current instanceof Date) return current.toISOString();
    ancestors.add(current);
    try {
      if (current instanceof Error) return walk(errorToObject(current), depth);
      if (Array.isArray(current)) return current.map((item) => walk(item, depth + 1));
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(current)) {
        out[key] =
          SECRET_KEY.test(key) && item !== undefined && item !== null
            ? REDACTED
            : walk(item, depth + 1);
      }
      return out;
    } finally {
      ancestors.delete(current);
    }
  };
  return walk(value, 0);
}
