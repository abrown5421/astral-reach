import { expect, test } from '@playwright/test';
import {
  closeMilestoneEvents,
  commander,
  loadScenario,
  resetClock,
  signInAs,
  skipTime,
} from './dev';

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
  await closeMilestoneEvents(page, ['Milestone 1: Expedition']);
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

test('on a busy vessel, a Commander chooses a head, trims a queue, cancels a task and moves crew', async ({
  page,
  request,
}) => {
  // Loading moves the dev clock on by the scenario's own skips (about four days), so no reset here.
  const loaded = await loadScenario(request, 'busy-vessel');
  const a = commander(loaded, 'a');
  skipped = a.commanderId;
  await signInAs(page, a.accountId);
  await page.goto(`/galaxy/${loaded.galaxyId}/departments`);
  await closeMilestoneEvents(page, ['Milestone 1: Expedition']);
  const card = (name: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });

  // Medical's head has left: a Deputy runs it until the Commander picks one of three candidates.
  const medical = card('Medical');
  await expect(medical.getByText('A Deputy (no benefit, no drawback)')).toBeVisible();
  const candidates = page.getByRole('region', { name: 'Candidates for head of Medical' });
  const choose = candidates.getByRole('button', { name: /^Choose the .* candidate/ });
  await expect(choose).toHaveCount(3);
  await choose.first().click();
  await expect(candidates).toHaveCount(0);
  await expect(medical.getByRole('button', { name: 'Read bio' })).toBeVisible();

  // Science: one drill running, three queued. Remove one, then cancel the running drill.
  const science = page.getByRole('region', { name: 'Science tasks' });
  await expect(science.getByText('Queue (3 of 3)')).toBeVisible();
  await science.getByRole('button', { name: 'Remove Drill (dev) from the queue' }).first().click();
  await expect(science.getByText('Queue (2 of 3)')).toBeVisible();
  await science.getByRole('button', { name: 'Cancel' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Cancel Drill (dev)?' });
  await expect(confirm.getByText(/Its inputs come back in full/)).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel task' }).click();
  // The next queued drill takes the free slot at once.
  await expect(science.getByText('Queue (1 of 3)')).toBeVisible();
  await expect(science.getByRole('timer', { name: 'Drill (dev) in Science' })).toBeVisible();

  // Move two crew from Science to Engineering; they count for neither until they arrive.
  const crew = card('Crew');
  await crew.getByLabel('From').selectOption('science');
  await crew.getByLabel('To').selectOption('engineering');
  await crew.getByLabel('Crew', { exact: true }).fill('2');
  await crew.getByRole('button', { name: 'Transfer' }).click();
  await expect(crew.getByRole('list', { name: 'Crew transfers' })).toContainText(
    '2 crew, Science to Engineering',
  );

  // Half a real day later every drill is done and the crew have arrived.
  await skipTime(request, a.commanderId, { real: { hours: 12 } });
  await page.reload();
  await expect(science.getByText('Nothing running.')).toBeVisible();
  await expect(science.getByText('Queue (0 of 3)')).toBeVisible();
  await expect(crew.getByRole('list', { name: 'Crew transfers' })).toHaveCount(0);
});
