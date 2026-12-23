// Cookies, written in-house (AR-0026: no new dependency). Only what the refresh cookie needs:
// reading the Cookie header and writing one Set-Cookie with its attributes.

const NAME = /^[A-Za-z0-9_-]+$/;
const VALUE = /^[A-Za-z0-9_\-.~]*$/;

/** The cookies a request sent, by name. Malformed pairs are skipped; the first of a name wins. */
export function parseCookies(header: string | undefined): Readonly<Record<string, string>> {
  const cookies: Record<string, string> = {};
  if (header === undefined) return cookies;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    let value = part.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1);
    }
    if (NAME.test(name) && VALUE.test(value) && !Object.hasOwn(cookies, name)) {
      cookies[name] = value;
    }
  }
  return cookies;
}

export interface CookieOptions {
  readonly path: string;
  /** Seconds until it expires; 0 deletes it. */
  readonly maxAgeSeconds: number;
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: 'Strict' | 'Lax';
}

/** One Set-Cookie value. Host-only: no Domain attribute, ever. */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  if (!NAME.test(name)) throw new Error(`Invalid cookie name "${name}".`);
  if (!VALUE.test(value)) throw new Error(`Invalid value for cookie "${name}".`);
  if (!/^\/[A-Za-z0-9/_-]*$/.test(options.path)) throw new Error(`Invalid cookie path.`);
  const parts = [
    `${name}=${value}`,
    `Path=${options.path}`,
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    `SameSite=${options.sameSite}`,
  ];
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}
