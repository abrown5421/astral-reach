import { expect, test } from '@playwright/test';
import { commander, loadScenario, resetClock, signInAs, skipTime } from './dev';

// The dev clock outlives a test, and the next test's scenario loads at its time: put it back.
let skipped: string | null = null;
test.afterEach(async ({ request }) => {
  if (skipped !== null) await resetClock(request, skipped);
  skipped = null;
});

test('a Commander starts a department task, watches its timer, and sees it finish after a skip', async ({
  page,
  request,
}) => {
  const loaded = await loadScenario(request, 'fresh-start');
  const a = commander(loaded, 'a');
  await resetClock(request, a.commanderId);
  await signInAs(page, a.accountId);

  await page.goto(`/galaxy/${loaded.galaxyId}`);
  await page
    .getByRole('list', { name: 'Panels at a glance' })
    .getByRole('link', { name: 'Open the Departments' })
    .click();
  await expect(page.getByRole('main', { name: 'Departments' })).toBeVisible();

  const science = page.getByRole('region', { name: 'Science tasks' });
  await expect(science.getByText('Nothing running.')).toBeVisible();
  await science.getByLabel('New Science task').selectOption('dev-drill-science');
  await science.getByRole('button', { name: 'Start' }).click();
  await expect(science.getByRole('timer', { name: 'Drill (dev) in Science' })).toBeVisible();
  const feed = page.getByRole('list', { name: 'Events' });
  await expect(feed.getByText('Science: Drill (dev) started.')).toBeVisible();

  // Every factor of its duration shows on keyboard focus (0055 46f).
  await science.getByRole('button', { name: 'Factors of Drill (dev)' }).focus();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Base time: 5 days' })).toBeVisible();

  // Five game days is about 20 real minutes.
  skipped = a.commanderId;
  await skipTime(request, a.commanderId, { real: { hours: 1 } });
  await page.reload();
  await expect(science.getByText('Nothing running.')).toBeVisible();
  await expect(page.getByText('Science: Drill (dev) done.').first()).toBeVisible();
});
