// A11Y-1, criterion 8: axe with the WCAG 2.2 AA tags finds no problems on any screen, dialog, menu or popup.
import { expect, test } from './fixtures';
import { screens, settled } from './screens';

test('every screen', async ({ page, checkA11y }) => {
  for (const s of await screens(page)) {
    await page.goto(s.path);
    await settled(page);
    await checkA11y();
  }
});

test('every dialog', async ({ page, checkA11y }) => {
  await page.goto('/deals');
  await settled(page);
  await page.getByRole('button', { name: 'New deal' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click();
  await expect(page.getByRole('dialog').getByText('Enter a name.')).toBeVisible();
  await checkA11y();
  await page.keyboard.press('Escape');

  await page.goto('/contacts');
  await settled(page);
  await page.getByRole('button', { name: 'New contact' }).click();
  await checkA11y();
  await page.keyboard.press('Escape');

  await page.goto('/organizations');
  await settled(page);
  await page.getByRole('button', { name: 'New organization' }).click();
  await checkA11y();
  await page.keyboard.press('Escape');
  await page.getByRole('row').nth(1).getByRole('button', { name: /^Delete/ }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await checkA11y();
  await page.keyboard.press('Escape');

  await page.goto('/pipeline');
  await settled(page);
  const name = await page.getByRole('list', { name: 'Proposal deals' }).locator('li a').first().innerText();
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).click();
  await page.getByRole('menuitem', { name: 'Lost' }).click();
  await expect(page.getByRole('dialog', { name: `Why was ${name} lost?` })).toBeVisible();
  await checkA11y();
});

test('every menu and popup', async ({ page, checkA11y }) => {
  await page.goto('/pipeline');
  await settled(page);
  const name = await page.getByRole('list', { name: 'New deals' }).locator('li a').first().innerText();
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).click();
  await expect(page.getByRole('menu')).toHaveCount(2);
  await checkA11y();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.getByRole('combobox', { name: /Search/ }).fill('north');
  await expect(page.getByRole('listbox')).toBeVisible();
  await checkA11y();
  await page.keyboard.press('Escape');

  await page.goto('/deals');
  await settled(page);
  await page.getByRole('button', { name: / Show$/ }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await checkA11y();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'New deal' }).first().click();
  await page.getByRole('dialog').getByRole('combobox', { name: /Organization/ }).fill('No');
  await expect(page.getByRole('listbox')).toBeVisible();
  await checkA11y();
});
