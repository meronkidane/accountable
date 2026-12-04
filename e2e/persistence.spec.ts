// RUN-4: each kind of change is still there after a reload.
import { expect, test } from './fixtures';
import { chooseOption, fillDeal, row } from './helpers/forms';

test('added, edited and deleted records stay that way after a reload', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'New organization' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Saltmarsh Ferries');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/contacts');
  await page.getByRole('button', { name: 'New contact' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Bea Okonjo');
  await chooseOption(page, dialog.getByRole('combobox', { name: /Organization/ }), 'Saltmarsh F', /Saltmarsh Ferries/);
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/deals');
  await page.getByRole('button', { name: 'New deal' }).click();
  dialog = page.getByRole('dialog');
  await fillDeal(page, dialog, { name: 'Ferry ticket machines', value: '15000', organization: 'Saltmarsh Ferries' });
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Ferry ticket');
  await expect(row(page, 'Ferry ticket machines')).toContainText('Bea Okonjo');
  await row(page, 'Ferry ticket machines').getByRole('button', { name: 'Edit Ferry ticket machines' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Value/ }).fill('17500');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(row(page, 'Ferry ticket machines')).toContainText('$17,500');

  await row(page, 'Ferry ticket machines').getByRole('button', { name: 'Delete Ferry ticket machines' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete deal' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await page.reload();
  await expect(page.getByText('Nothing matches')).toBeVisible();

  await page.goto('/contacts?q=Bea%20Okonjo');
  await expect(row(page, 'Bea Okonjo')).toContainText('Saltmarsh Ferries');
});
