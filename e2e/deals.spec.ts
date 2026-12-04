// Criteria 2 and 3, DEAL, STAGE-8, TABLE, DEL: deals end to end.
import { api, expect, test } from './fixtures';
import { chooseOption, fillDeal, row } from './helpers/forms';

const select = async (page: import('@playwright/test').Page, label: string, option: string) => {
  await page.getByRole('button', { name: new RegExp(` ${label}$`) }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

test('add, find, filter, sort, edit and delete a deal', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'New deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New deal' });
  await fillDeal(page, dialog, { name: 'Ferry terminal kiosks', value: '41250', organization: 'Northfield Freight' });
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Ferry terminal');
  await expect(row(page, 'Ferry terminal kiosks')).toContainText('$41,250');
  await expect(row(page, 'Ferry terminal kiosks')).toContainText('New');

  await row(page, 'Ferry terminal kiosks').getByRole('button', { name: 'Edit Ferry terminal kiosks' }).click();
  const edit = page.getByRole('dialog');
  await edit.getByRole('button', { name: / Stage \(required\)$/ }).click();
  await page.getByRole('option', { name: 'Proposal' }).click();
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'Ferry terminal kiosks')).toContainText('Proposal');
  await expect(row(page, 'Ferry terminal kiosks')).toContainText('50%');

  await row(page, 'Ferry terminal kiosks').getByRole('button', { name: 'Delete Ferry terminal kiosks' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete deal' }).click();
  await expect(page.getByText('Nothing matches')).toBeVisible();
});

test('the open, late and stage filters, and sorting by value', async ({ page }) => {
  await page.goto('/deals');
  await select(page, 'Show', 'Late');
  await expect(page).toHaveURL(/filter=late/);
  const late = page.getByRole('table').locator('tbody tr');
  await expect(late.first()).toContainText('Late');
  const lateCount = await late.count();
  for (let i = 0; i < lateCount; i++) await expect(late.nth(i)).toContainText('Late');

  await select(page, 'Show', 'Won');
  await expect(page.getByRole('table').locator('tbody tr').first()).toContainText('Won');
  await select(page, 'Show', 'Open');
  await expect(page.getByRole('table').locator('tbody tr').first()).not.toContainText('Won');
  const rows = () => page.getByRole('table').locator('tbody tr').allInnerTexts();
  await expect.poll(async () => (await rows()).every((t) => !/\bWon\b|\bLost\b/.test(t))).toBe(true);
  await page.getByRole('button', { name: /^Value/ }).click();
  await page.getByRole('button', { name: /^Value/ }).click();
  await expect(page.getByRole('columnheader', { name: /^Value/ })).toHaveAttribute('aria-sort', 'descending');
  const values = async () =>
    (await rows()).map((t) => Number((t.match(/\$[\d,]+/) ?? ['0'])[0].replace(/\D/g, '')));
  await expect.poll(async () => {
    const v = await values();
    return v.length > 1 && v.every((n, i) => i === 0 || v[i - 1] >= n);
  }).toBe(true);
});

test("the main contact must be from the deal's organization", async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'New deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New deal' });
  await chooseOption(page, dialog.getByRole('combobox', { name: /Organization/ }), 'Northfield', /Northfield Freight/);
  const contacts = await api<{ items: { name: string; organization: { name: string } }[] }>(page, '/api/contacts?page_size=100&q=');
  const others = contacts.items.filter((c) => c.organization.name !== 'Northfield Freight').map((c) => c.name);
  await dialog.getByRole('combobox', { name: /Main contact/ }).click();
  const offered = await page.getByRole('listbox').getByRole('option').allInnerTexts();
  expect(offered.length).toBeGreaterThan(0);
  for (const name of offered) expect(others).not.toContain(name);
});

test("a lost deal's page shows Closed on and the reason", async ({ page }) => {
  const lost = await api<{ items: { id: number; name: string; organization: { name: string }; contact: { name: string } }[] }>(page, '/api/deals?filter=lost&page_size=1');
  const d = lost.items[0];
  await page.goto(`/deals/${d.id}`);
  const details = page.getByRole('region', { name: 'Details' });
  await expect(page.getByRole('heading', { level: 1, name: d.name })).toBeVisible();
  for (const label of ['Stage', 'Value', 'Probability of close', 'Expected revenue', 'Closed on', 'Organization', 'Main contact', 'Lost reason']) {
    await expect(details.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(details.getByRole('link', { name: d.organization.name })).toBeVisible();
  await expect(details.getByRole('link', { name: d.contact.name })).toBeVisible();

  const open = await api<{ items: { id: number }[] }>(page, '/api/deals?filter=open&page_size=1');
  await page.goto(`/deals/${open.items[0].id}`);
  await expect(page.getByRole('region', { name: 'Details' }).getByText('Expected close date', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete deal' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete deal' }).click();
  await expect(page).toHaveURL(/\/deals(\?|$)/);
});
