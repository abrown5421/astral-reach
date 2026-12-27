import { expect, test } from '@playwright/test';
import { commander, loadScenario, resetClock, signInAs, skipTime } from './dev';

test('a fresh-start Commander signs in, sees the Bridge, and time moves on', async ({
  page,
  request,
}) => {
  const loaded = await loadScenario(request, 'fresh-start');
  const a = commander(loaded, 'a');
  await resetClock(request, a.commanderId);
  await signInAs(page, a.accountId);

  await page.goto(`/galaxy/${loaded.galaxyId}`);
  await expect(page.getByRole('heading', { name: 'Bridge' })).toBeVisible();
  const bar = page.getByRole('banner').first();
  await expect(bar.getByText(a.displayName)).toBeVisible();
  await expect(bar.getByText(/^Year 1, month 1, day 1,/)).toBeVisible();

  // A quarter of a real day is a quarter of a game year (0013).
  await skipTime(request, a.commanderId, { real: { hours: 6 } });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bridge' })).toBeVisible();
  await expect(bar.getByText(/^Year 1, month 4, day [12],/)).toBeVisible();
});
