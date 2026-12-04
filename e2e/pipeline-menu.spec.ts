// PIPE-5: moving a deal from its card's menu.
import { expect, test } from './fixtures';
import { cards, names } from './pipeline-helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline');
  await expect(cards(page, 'New').first()).toBeVisible();
});

test('Move to another stage', async ({ page }) => {
  const name = (await names(page, 'Qualified'))[1];
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).click();
  await page.getByRole('menuitem', { name: 'Proposal' }).click();
  await expect.poll(() => names(page, 'Proposal')).toContain(name);
  expect((await names(page, 'Proposal'))[0]).toBe(name);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'Proposal')).toContain(name);
});

test('Move up and Move down', async ({ page }) => {
  const before = await names(page, 'New');
  await page.getByRole('button', { name: `More actions for ${before[1]}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move up' }).click();
  await expect.poll(() => names(page, 'New')).toEqual([before[1], before[0], ...before.slice(2)]);
  await page.getByRole('button', { name: `More actions for ${before[1]}`, exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Move down' }).click();
  await page.getByRole('menuitem', { name: 'Move down' }).waitFor({ state: 'detached' });
  await expect.poll(() => names(page, 'New')).toEqual(before);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'New')).toEqual(before);
});

test('a refused Move up is announced as refused, never as moved', async ({ page }) => {
  const before = await names(page, 'New');
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'Try again.', blockers: [] }) }),
  );
  await page.getByRole('button', { name: `More actions for ${before[1]}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move up' }).click();
  const announcer = page.getByTestId('announcer');
  await expect(announcer).toContainText(`${before[1]} couldn't be moved.`);
  // The old code announced "moved" just after the refusal, which replaced it. Give that time to happen.
  await page.waitForTimeout(500);
  await expect(announcer).toContainText(`${before[1]} couldn't be moved.`);
  await expect.poll(() => names(page, 'New')).toEqual(before);
});
