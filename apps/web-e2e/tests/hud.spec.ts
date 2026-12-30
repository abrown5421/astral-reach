import { expect, test } from '@playwright/test';
import {
  closeMilestoneEvents,
  commander,
  loadScenario,
  resetClock,
  signInAs,
  skipTime,
} from './dev';

test('a fresh-start Commander signs in, opens the Bridge from the Overview, and time moves on', async ({
  page,
  request,
}) => {
  const loaded = await loadScenario(request, 'fresh-start');
  const a = commander(loaded, 'a');
  await resetClock(request, a.commanderId);
  await signInAs(page, a.accountId);

  await page.goto(`/galaxy/${loaded.galaxyId}`);
  await closeMilestoneEvents(page, ['Milestone 1: Expedition']);
  // A galaxy opens at the Overview; a panel's card opens its Focus (Command Depths, 0119).
  await expect(page.getByRole('main', { name: 'Overview' })).toBeVisible();
  await page
    .getByRole('list', { name: 'Panels at a glance' })
    .getByRole('link', { name: 'Open the Bridge' })
    .click();
  await expect(page.getByRole('main', { name: 'Bridge' })).toBeVisible();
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

test('a returning Commander reads the "while you were away" report, then dismisses it for good', async ({
  page,
  request,
}) => {
  const loaded = await loadScenario(request, 'away-report');
  const a = commander(loaded, 'a');
  await resetClock(request, a.commanderId);
  await signInAs(page, a.accountId);

  // Two days away: both dev timers finish while the Commander is gone (AR-0098).
  await skipTime(request, a.commanderId, { real: { days: 2 } });
  await page.goto(`/galaxy/${loaded.galaxyId}`);
  await closeMilestoneEvents(page, ['Milestone 1: Expedition']);
  const report = page.getByRole('list', { name: 'While you were away' });
  await expect(report.getByRole('listitem')).toHaveText(['Dev timer done: Calibration ×2']);
  const feed = page.getByRole('list', { name: 'Events' });
  await expect(feed.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(report).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('main', { name: 'Overview' })).toBeVisible();
  await expect(report).toHaveCount(0);
  await resetClock(request, a.commanderId);
});
