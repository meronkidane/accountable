// Criterion 4, PIPE-3, PIPE-6: moving deals by mouse.
import { drag } from './helpers/drag';
import { expect, test } from './fixtures';
import { card, cards, column, names } from './pipeline-helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline');
  await expect(cards(page, 'New').first()).toBeVisible();
});

test('drag to another column changes stage and probability', async ({ page }) => {
  const name = (await names(page, 'New'))[0];
  await drag(page, card(page, name), column(page, 'Qualified'), 'top');
  await expect(card(page, name)).toBeVisible();
  expect(await names(page, 'Qualified')).toContain(name);
  expect(await names(page, 'New')).not.toContain(name);

  await page.goto(`/deals?q=${encodeURIComponent(name)}`);
  const row = page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
  await expect(row).toContainText('Qualified');
  await expect(row).toContainText('25%');
});

test('drop lower and higher in its own column, and the order survives a reload', async ({ page }) => {
  const before = await names(page, 'Proposal');
  await drag(page, card(page, before[0]), card(page, before[2]), 'center');
  await expect.poll(() => names(page, 'Proposal')).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'Proposal')).toEqual([before[1], before[2], before[0], ...before.slice(3)]);

  const now = await names(page, 'Proposal');
  await drag(page, card(page, now[3]), card(page, now[0]), 'top');
  await expect.poll(() => names(page, 'Proposal')).toEqual([now[3], now[0], now[1], now[2], ...now.slice(4)]);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page, 'Proposal')).toEqual([now[3], now[0], now[1], now[2], ...now.slice(4)]);
});

test('totals change before the server answers', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/api/deals/*/move', async (route) => {
    await held;
    await route.continue();
  });
  const heading = page.getByRole('region', { name: 'New' }).locator('header');
  const countBefore = await heading.locator('.num').first().innerText();
  const name = (await names(page, 'New'))[0];
  await drag(page, card(page, name), column(page, 'Negotiation'), 'top');
  await expect(heading.locator('.num').first()).toHaveText(`${Number(countBefore.replace(/\D/g, '')) - 1} deals`);
  expect(await names(page, 'Negotiation')).toContain(name);
  release();
  await page.waitForLoadState('networkidle');
});

test('a move the server refuses goes back, with a message', async ({ page }) => {
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'Try again.', blockers: [] }) }),
  );
  const name = (await names(page, 'New'))[0];
  await drag(page, card(page, name), column(page, 'Proposal'), 'top');
  await expect(page.getByText(`${name} couldn't be moved.`, { exact: false }).first()).toBeVisible();
  await expect.poll(() => names(page, 'New')).toContain(name);
  expect(await names(page, 'Proposal')).not.toContain(name);
});
