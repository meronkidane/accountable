// Criteria 5 and 6, DASH-1 to DASH-9: the dashboard matches the data and keeps up with changes.
import type { Page } from '@playwright/test';
import { API, api, expect, test } from './fixtures';

interface Dashboard {
  today: string;
  this_month: { revenue: number; deals: number };
  last_month: { revenue: number; deals: number };
  open: { value: number; count: number; expected: number };
}
const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
const tile = (page: Page, label: string) => page.locator('dl[aria-label="Headline figures"] > div').filter({ hasText: label });

async function openDeal(page: Page, stage = 'negotiation') {
  const list = await api<{ items: { id: number; name: string; value: number }[] }>(page, `/api/deals?filter=${stage}&page_size=1`);
  return list.items[0];
}

test('headline figures match the API, and the follow-ups are in view at 1,440 by 900', async ({ page, checkA11y }) => {
  await page.goto('/');
  const d = await api<Dashboard>(page, '/api/dashboard');
  await expect(tile(page, 'Revenue won this month')).toContainText(usd(d.this_month.revenue));
  await expect(tile(page, 'Revenue won this month')).toContainText(usd(d.last_month.revenue));
  await expect(tile(page, 'Deals won this month')).toContainText(String(d.this_month.deals));
  await expect(tile(page, 'Open pipeline')).toContainText(usd(d.open.value));
  await expect(tile(page, 'Open pipeline')).toContainText(`${d.open.count} open deals`);
  await expect(tile(page, 'Expected revenue')).toContainText(usd(d.open.expected));
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page).toHaveTitle('Dashboard · Accountable');

  await expect(tile(page, 'Expected revenue')).toBeInViewport();
  await expect(page.getByRole('region', { name: /^Overdue/ }).locator('label').first()).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toBeVisible();
  await checkA11y();
});

test('a deal won on the board raises this month, and recent activity shows the move', async ({ page }) => {
  const before = await api<Dashboard>(page, '/api/dashboard');
  const deal = (await openDeal(page))!;
  const r = await page.request.post(`${API}/api/deals/${deal.id}/move`, { data: { stage: 'won', after_id: null } });
  expect(r.ok()).toBeTruthy();
  await page.goto('/');
  await expect(tile(page, 'Revenue won this month')).toContainText(usd(before.this_month.revenue + deal.value));
  await expect(tile(page, 'Deals won this month')).toContainText(String(before.this_month.deals + 1));
  await expect(tile(page, 'Open pipeline')).toContainText(`${before.open.count - 1} open deals`);
  const recent = page.getByRole('region', { name: 'Recent activity' });
  await expect(recent.getByRole('listitem').first()).toContainText('Moved from Negotiation to Won');
  await expect(recent.getByRole('link', { name: deal.name }).first()).toHaveAttribute('href', `/deals/${deal.id}`);
});

test('a follow-up logged for today appears under Due today, and Mark done removes it', async ({ page }) => {
  const deal = (await openDeal(page, 'proposal'))!;
  const { today } = await api<{ today: string }>(page, '/api/health');
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('textbox', { name: /Description/ }).fill('Ring about the signed order');
  await page.getByLabel('Follow-up date').fill(today);
  await page.getByRole('button', { name: 'Log note' }).click();
  await expect(page.getByText('Ring about the signed order')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  const dueToday = page.getByRole('region', { name: /^Due today/ });
  await expect(dueToday).toContainText('Ring about the signed order');
  await expect(dueToday.getByRole('heading')).toContainText('4');
  await page.getByRole('checkbox', { name: 'Mark done: Ring about the signed order' }).locator('xpath=ancestor::label').click();
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByText('Ring about the signed order')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: /^Due today/ })).not.toContainText('Ring about the signed order');
});

test('Show more reaches every open follow-up', async ({ page }) => {
  await page.goto('/');
  const list = page.getByRole('region', { name: 'Follow-ups' });
  await expect(list.getByRole('checkbox')).toHaveCount(20);
  await list.getByRole('button', { name: 'Show more' }).click();
  await expect(list.getByRole('checkbox')).toHaveCount(25);
  await expect(list.getByRole('button', { name: 'Show more' })).toHaveCount(0);
});

test('each chart has a table view and a summary', async ({ page, checkA11y }) => {
  await page.goto('/');
  for (const name of ['Won by month', 'Open pipeline by stage', 'Sales funnel']) {
    const panel = page.getByRole('region', { name });
    await expect(panel).toHaveAttribute('aria-describedby', /.+/);
    await panel.getByRole('button', { name: 'Show as table' }).click();
    await expect(panel.getByRole('table', { name })).toBeVisible();
  }
  const won = page.getByRole('table', { name: 'Won by month' });
  await expect(won.getByRole('row')).toHaveCount(13);
  await expect(won).toContainText('(so far)');
  await expect(page.getByRole('table', { name: 'Open pipeline by stage' }).getByRole('row')).toHaveCount(5);
  await expect(page.getByRole('table', { name: 'Sales funnel' }).getByRole('row')).toHaveCount(6);
  await checkA11y();
});
