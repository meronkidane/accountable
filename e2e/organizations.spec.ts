// Criteria 2 and 3, ORG, TABLE, DEL: organizations end to end.
import { expect, test } from './fixtures';
import { fillDeal, row } from './helpers/forms';

test('add, find, sort, edit and delete an organization', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'New organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'New organization' });
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog.getByText('Enter a name.')).toBeVisible();
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Lantern Works');
  await dialog.getByRole('textbox', { name: 'Website' }).fill('lantern.example');
  await dialog.getByRole('combobox', { name: 'Industry' }).fill('Manufacturing');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Organization added.').first()).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('lantern');
  await expect(page).toHaveURL(/q=lantern/);
  await expect(row(page, 'Lantern Works')).toBeVisible();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('');

  await page.getByRole('button', { name: /^Name/ }).click();
  await expect(page.getByRole('columnheader', { name: /^Name/ })).toHaveAttribute('aria-sort', 'descending');
  await expect(page).toHaveURL(/order=desc/);

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('lantern');
  await row(page, 'Lantern Works').getByRole('button', { name: 'Edit Lantern Works' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit organization' });
  await edit.getByRole('textbox', { name: /^Name/ }).fill('Lantern Works Ltd');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'Lantern Works Ltd')).toBeVisible();

  await row(page, 'Lantern Works Ltd').getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lantern Works Ltd' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^lantern.example/ })).toHaveAttribute('href', 'https://lantern.example');
  await page.getByRole('button', { name: 'Delete organization' }).click();
  const del = page.getByRole('alertdialog', { name: 'Delete Lantern Works Ltd?' });
  await expect(del).toContainText("This can't be undone.");
  await del.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page).toHaveURL(/\/organizations(\?|$)/);
  await expect(page.getByText('Lantern Works Ltd', { exact: true })).toHaveCount(0);
});

test('an organization with contacts and deals cannot be deleted, and says which', async ({ page }) => {
  await page.goto('/organizations?q=Northfield');
  await row(page, 'Northfield Freight').getByRole('button', { name: 'Delete Northfield Freight' }).click();
  const dialog = page.getByRole('alertdialog', { name: "Northfield Freight can't be deleted yet" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link').first()).toHaveAttribute('href', /\/(contacts|deals)\/\d+/);
  await expect(dialog.getByRole('button', { name: 'Delete organization' })).toHaveCount(0);
});

test("a contact and a deal added on an organization's page are linked to it", async ({ page }) => {
  await page.goto('/organizations?q=Northfield');
  await row(page, 'Northfield Freight').getByRole('link').click();
  await page.getByRole('button', { name: 'Add contact' }).click();
  const c = page.getByRole('dialog', { name: 'New contact' });
  await expect(c.getByRole('combobox', { name: /Organization/ })).toHaveValue('Northfield Freight');
  await c.getByRole('textbox', { name: /^Name/ }).fill('Ines Calder');
  await c.getByRole('button', { name: 'Add contact' }).click();
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: 'Ines Calder' })).toBeVisible();

  await page.getByRole('button', { name: 'Add deal' }).click();
  const d = page.getByRole('dialog', { name: 'New deal' });
  await expect(d.getByRole('combobox', { name: /Organization/ })).toHaveValue('Northfield Freight');
  await fillDeal(page, d, { name: 'Northfield lockers', value: '8000' });
  await d.getByRole('button', { name: 'Add deal' }).click();
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Northfield lockers' })).toBeVisible();
});
