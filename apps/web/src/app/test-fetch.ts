// A fake `fetch` for API client tests: answers by method and path, and records every request.
import { vi } from 'vitest';

export type Handler = (request: Request) => Response | Promise<Response>;

export const ACCOUNT_ID = `account-${'a'.repeat(32)}`;
export const REQUEST_ID = '6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f';

export function session(accessToken: string) {
  return {
    accessToken,
    expiresAt: 1_767_225_900_000,
    accountId: ACCOUNT_ID,
    mustAcceptTerms: false,
  };
}

export function apiError(status: number, code: string, details?: Record<string, unknown>) {
  const error = {
    code,
    message: `${code} happened.`,
    requestId: REQUEST_ID,
    ...(details ? { details } : {}),
  };
  return Response.json({ error }, { status, headers: { 'X-Request-Id': REQUEST_ID } });
}

export function fakeFetch(routes: Record<string, Handler>) {
  const requests: Request[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    requests.push(request.clone());
    const path = new URL(request.url).pathname;
    const handler = routes[`${request.method} ${path}`];
    if (handler === undefined) return Response.json({ unrouted: path }, { status: 599 });
    return handler(request);
  });
  vi.stubGlobal('fetch', fetch);
  const to = (method: string, path: string) =>
    requests.filter((r) => r.method === method && new URL(r.url).pathname === path);
  return { fetch, requests, to };
}

export const GALAXY_ID = `galaxy-${'b'.repeat(32)}`;

/** A profile as `GET /api/me` answers it. */
export function profile(overrides: Record<string, unknown> = {}) {
  return {
    accountId: ACCOUNT_ID,
    displayName: 'Commander Vale',
    email: 'vale@example.com',
    emailVerified: true,
    signInMethods: ['password'],
    settings: {},
    commanders: [{ galaxyId: GALAXY_ID, commanderId: 'commander-a', joinedAt: 1_767_225_600_000 }],
    insignia: null,
    insigniaUnlocks: [],
    mustAcceptTerms: false,
    ...overrides,
  };
}

/** The account's galaxies as `GET /api/galaxies` answers them (AR-0099). */
export function myGalaxies(galaxies: Record<string, unknown>[] = [myGalaxy()]) {
  return { galaxies };
}

/** One of the account's galaxies, as `GET /api/galaxies` lists it. */
export function myGalaxy(overrides: Record<string, unknown> = {}) {
  return {
    galaxyId: GALAXY_ID,
    name: 'The Veil of Orrin',
    status: 'enrolling',
    commanderCount: 3,
    createdAt: 1_767_225_000_000,
    windowEndsAt: 1_769_039_400_000,
    commanderId: 'commander-a',
    joinedAt: 1_767_225_600_000,
    ...overrides,
  };
}
