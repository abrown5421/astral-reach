// Helpers over the API's dev tools (AR-0062): scenarios, dev sign-in and the dev clock. They call
// the suite's API directly, except sign-in, which goes through the web app's address so the
// refresh cookie lands in the browser.
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { API_URL } from './urls';

export interface LoadedScenario {
  readonly scenario: string;
  readonly galaxyId: string;
  readonly commanders: readonly {
    readonly label: string;
    readonly commanderId: string;
    readonly accountId: string;
    readonly displayName: string;
  }[];
}

/** Loads a scenario (replacing its galaxy if it's already loaded). */
export async function loadScenario(
  request: APIRequestContext,
  name: string,
): Promise<LoadedScenario> {
  const response = await request.post(`${API_URL}/api/dev/scenarios/${name}/load`);
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as LoadedScenario;
}

/** The scenario Commander with this label. */
export function commander(loaded: LoadedScenario, label: string) {
  const found = loaded.commanders.find((c) => c.label === label);
  if (found === undefined) throw new Error(`${loaded.scenario} has no Commander labeled ${label}.`);
  return found;
}

/** Signs the page's browser in as a dev account; the next page load starts the session. */
export async function signInAs(page: Page, accountId: string): Promise<void> {
  const response = await page.request.post('/api/dev/sign-in-as', { data: { accountId } });
  expect(response.status(), await response.text()).toBe(200);
}

export type Duration = Partial<Record<'days' | 'hours' | 'minutes' | 'seconds', number>>;
export type GameDuration = Partial<
  Record<'years' | 'months' | 'days' | 'hours' | 'minutes', number>
>;

/** Moves the dev clock forward, in real or game time, acting as a scenario Commander. */
export async function skipTime(
  request: APIRequestContext,
  commanderId: string,
  by: { readonly real: Duration } | { readonly game: GameDuration },
): Promise<void> {
  const response = await request.post(`${API_URL}/api/dev/clock/skip`, {
    headers: { 'X-Dev-Commander': commanderId },
    data: by,
  });
  expect(response.status(), await response.text()).toBe(200);
}

/** Puts the dev clock back to real time, so each test starts from the same clock. */
export async function resetClock(request: APIRequestContext, commanderId: string): Promise<void> {
  const response = await request.post(`${API_URL}/api/dev/clock/reset`, {
    headers: { 'X-Dev-Commander': commanderId },
  });
  expect(response.status(), await response.text()).toBe(200);
}

/**
 * Closes the open milestone events (AR-0116), which show one at a time, by their dialog names in
 * order ("Milestone 1: Expedition", …); then no milestone event is left. A new Commander has
 * Expedition waiting.
 */
export async function closeMilestoneEvents(page: Page, names: readonly string[]): Promise<void> {
  for (const name of names) {
    const dialog = page.getByRole('dialog', { name });
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.getByRole('dialog', { name: /^Milestone \d+:/ })).toHaveCount(0);
}
