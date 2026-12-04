// PIPE-4, criterion 8: moving deals with the keyboard alone, with each step announced.
import { expect, test } from './fixtures';
import { cards, names } from './pipeline-helpers';

const liveRegion = (page: import('@playwright/test').Page) => page.locator('[id^="DndLiveRegion"]');

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline');
  await expect(cards(page, 'New').first()).toBeVisible();
});

test('pick up, move across columns and drop', async ({ page }) => {
  const name = (await names(page, 'New'))[0];
  const total = (await names(page, 'New')).length;
  await page.getByRole('button', { name: `Move ${name}`, exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toHaveText(`Picked up ${name}, in New, position 1 of ${total}.`);
  await page.keyboard.press('ArrowRight');
  await expect(liveRegion(page)).toContainText(`${name} is over Qualified`);
  await page.keyboard.press('ArrowRight');
  await expect(liveRegion(page)).toContainText(`${name} is over Proposal`);
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toHaveText(`Dropped ${name} in Proposal.`);
  await expect.poll(() => names(page, 'Proposal')).toContain(name);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'Proposal')).toContain(name);
  expect(await names(page, 'New')).not.toContain(name);
});

test('move down within a column', async ({ page }) => {
  const before = await names(page, 'Qualified');
  await page.getByRole('button', { name: `Move ${before[0]}`, exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toContainText('Picked up');
  await page.keyboard.press('ArrowDown');
  await expect(liveRegion(page)).toContainText('position 2 of');
  await page.keyboard.press('ArrowDown');
  await expect(liveRegion(page)).toContainText('position 3 of');
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toContainText('Dropped');
  await expect.poll(() => names(page, 'Qualified')).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'Qualified')).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
});

test('Escape cancels', async ({ page }) => {
  const before = await names(page, 'New');
  await page.getByRole('button', { name: `Move ${before[0]}`, exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toContainText('Picked up');
  await page.keyboard.press('ArrowRight');
  await expect(liveRegion(page)).toContainText('is over Qualified');
  await page.keyboard.press('Escape');
  await expect(liveRegion(page)).toContainText(`Moving ${before[0]} was cancelled.`);
  expect(await names(page, 'New')).toEqual(before);
});
