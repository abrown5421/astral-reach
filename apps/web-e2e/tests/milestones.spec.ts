import { expect, test } from '@playwright/test';
import { closeMilestoneEvents, commander, loadScenario, resetClock, signInAs } from './dev';

let skipped: string | null = null;
test.afterEach(async ({ request }) => {
  if (skipped !== null) await resetClock(request, skipped);
});

test('a Commander who earned three milestones at once closes the events in order and checks progress', async ({
  page,
  request,
}) => {
  // Loading moves the dev clock on by the scenario's skip (two real hours), so no reset here.
  const loaded = await loadScenario(request, 'milestone-ladder');
  const a = commander(loaded, 'a');
  skipped = a.commanderId;
  await signInAs(page, a.accountId);
  await page.goto(`/galaxy/${loaded.galaxyId}/milestones`);

  // Landfall reached the Home System stage: its notice comes first, then the milestone events.
  await page
    .getByRole('dialog', { name: 'Home System stage reached' })
    .getByRole('button', { name: 'Continue' })
    .click();
  await closeMilestoneEvents(page, [
    'Milestone 1: Expedition',
    'Milestone 2: Survey',
    'Milestone 3: Landfall',
    'Milestone 4: Settlement',
  ]);

  const main = page.getByRole('main', { name: 'Milestones' });
  await expect(main.getByText('4: Settlement')).toBeVisible();
  await expect(
    main.getByRole('heading', { name: 'Next: Milestone 5, Small Colony' }),
  ).toBeVisible();
  await expect(page.getByRole('banner').first().getByText('Settlement')).toBeVisible();

  // The ladder: four awarded, the rest named with what they unlock.
  const rows = main.getByRole('table').getByRole('row');
  await expect(rows).toHaveCount(22);
  await expect(rows.nth(5)).toContainText('Small Colony');
  await expect(rows.nth(5)).toContainText('Not yet');

  // Closed events stay closed.
  await page.reload();
  await expect(main.getByText('4: Settlement')).toBeVisible();
  await expect(page.getByRole('dialog', { name: /^Milestone \d+:/ })).toHaveCount(0);
});
