// Criteria 2 and 3, CON, TABLE, DEL: contacts end to end.
import { api, expect, test } from './fixtures';
import { chooseOption, fillDeal, row } from './helpers/forms';

const select = async (page: import('@playwright/test').Page, label: string, option: string) => {
  await page.getByRole('button', { name: new RegExp(` ${label}$`) }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

test('add, find, filter, sort, edit and delete a contact', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'New contact' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New contact' });
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Rhea Lindqvist');
  await chooseOption(page, dialog.getByRole('combobox', { name: /Organization/ }), 'Harbor', /Harbor & Pine/);
  await dialog.getByRole('textbox', { name: 'Email' }).fill('rhea@example.com');
  await dialog.getByRole('textbox', { name: 'Phone' }).fill('+1 (555) 010-2233');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('Rhea L');
  await expect(row(page, 'Rhea Lindqvist')).toContainText('Lead');
  await select(page, 'Status', 'Customers');
  await expect(page).toHaveURL(/filter=customer/);
  await expect(page.getByText('Nothing matches')).toBeVisible();
  await page.getByRole('button', { name: 'Clear the search and filter' }).click();
  await expect(page).not.toHaveURL(/filter=/);

  await select(page, 'Status', 'Customers');
  await expect(page).toHaveURL(/filter=customer/);
  // The table keeps the last rows on screen until the new ones arrive, so wait for them.
  await expect
    .poll(async () => {
      const rows = await page.getByRole('table').locator('tbody tr').allInnerTexts();
      return rows.length > 0 && rows.every((r) => r.includes('Customer'));
    })
    .toBe(true);

  await page.goto('/contacts?q=Rhea');
  await page.getByRole('button', { name: /^Organization/ }).click();
  await expect(page.getByRole('columnheader', { name: /^Organization/ })).toHaveAttribute('aria-sort', 'ascending');

  await row(page, 'Rhea Lindqvist').getByRole('link', { name: 'Rhea Lindqvist' }).click();
  await expect(page.getByRole('link', { name: 'rhea@example.com' })).toHaveAttribute('href', 'mailto:rhea@example.com');
  await expect(page.getByRole('link', { name: '+1 (555) 010-2233' })).toHaveAttribute('href', 'tel:+15550102233');
  await expect(page.getByRole('link', { name: /Harbor & Pine/ }).first()).toHaveAttribute('href', /\/organizations\/\d+/);
  await expect(page.getByRole('region', { name: 'Timeline' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit contact' }).click();
  const edit = page.getByRole('dialog');
  await edit.getByRole('textbox', { name: 'Job title' }).fill('Head of Operations');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('main')).toContainText('Head of Operations');

  await page.getByRole('button', { name: 'Delete contact' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete contact' }).click();
  await expect(page).toHaveURL(/\/contacts(\?|$)/);
});

test("New deal on a contact's page is linked to them and their organization", async ({ page }) => {
  const list = await api<{ items: { id: number; name: string; organization: { name: string } }[] }>(page, '/api/contacts?status=lead&page_size=1');
  const c = list.items[0];
  await page.goto(`/contacts/${c.id}`);
  await page.getByRole('region', { name: 'Deals' }).getByRole('button', { name: 'New deal' }).click();
  const d = page.getByRole('dialog', { name: 'New deal' });
  await expect(d.getByRole('combobox', { name: /Organization/ })).toHaveValue(c.organization.name);
  await expect(d.getByRole('combobox', { name: /Main contact/ })).toHaveValue(c.name);
  await fillDeal(page, d, { name: 'Pilot for the east depot', value: '9500' });
  await d.getByRole('button', { name: 'Add deal' }).click();
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Pilot for the east depot' })).toBeVisible();
});

test("a main contact's organization can't change, and the deals are listed", async ({ page }) => {
  const deals = await api<{ items: { name: string; contact: { id: number; name: string } }[] }>(page, '/api/deals?filter=open&page_size=1');
  const { contact, name } = deals.items[0];
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Edit contact' }).click();
  const edit = page.getByRole('dialog');
  await chooseOption(page, edit.getByRole('combobox', { name: /Organization/ }), 'Quarry', /Quarry Hill/);
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit.getByRole('alert')).toContainText("organization can't change");
  await expect(edit.getByRole('link', { name })).toBeVisible();
});
