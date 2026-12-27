// The dev accounts the debug panel knows for each galaxy (AR-0061): remembered from scenario loads
// and resets, so "Sign in as" can offer them later. Browser-local; the API has no list of them.
import { useSyncExternalStore } from 'react';

export interface KnownAccount {
  readonly label: string;
  readonly commanderId: string;
  readonly accountId: string;
}

const key = (galaxyId: string) => `astral-reach:dev-accounts:${galaxyId}`;
const listeners = new Set<() => void>();

function stored(galaxyId: string): string {
  try {
    return localStorage.getItem(key(galaxyId)) ?? '[]';
  } catch {
    return '[]';
  }
}

function parse(raw: string): KnownAccount[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KnownAccount[]) : [];
  } catch {
    return [];
  }
}

export function knownAccounts(galaxyId: string): KnownAccount[] {
  return parse(stored(galaxyId));
}

export function rememberAccounts(galaxyId: string, accounts: readonly KnownAccount[]): void {
  try {
    localStorage.setItem(key(galaxyId), JSON.stringify(accounts));
  } catch {
    // Storage blocked: the account ID field still works.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The galaxy's known accounts, updated when they change. */
export function useKnownAccounts(galaxyId: string | null): KnownAccount[] {
  // The stored string is the snapshot, so React compares by value and re-renders only on change.
  const raw = useSyncExternalStore(subscribe, () => (galaxyId === null ? '[]' : stored(galaxyId)));
  return parse(raw);
}
