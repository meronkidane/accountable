// Criterion 1, RUN-8, LOOK-5: the app opens on the dashboard, every screen has its titles, and nothing shouts.
import { expect, test } from './fixtures';
import { screens, settled } from './screens';

const noExclamation = async (page: import('@playwright/test').Page, where: string) => {
  const text = await page.locator('body').innerText();
  expect(text.includes('!'), `an exclamation mark on ${where}`).toBe(false);
};

test('opens on the dashboard, and every screen has its title and tab title', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  for (const s of await screens(page)) {
    await page.goto(s.path);
    await settled(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.title);
    await expect(page).toHaveTitle(`${s.title} · Accountable`);
    await expect(page.locator('main')).not.toBeEmpty();
    await noExclamation(page, s.path);
  }
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await noExclamation(page, 'the not-found page');
});

test('no dialog has an exclamation mark', async ({ page }) => {
  await page.goto('/deals');
  await settled(page);
  for (const button of ['New deal']) {
    await page.getByRole('button', { name: button }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click();
    await noExclamation(page, `the ${button} dialog`);
    await page.keyboard.press('Escape');
  }
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'New contact' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click();
  await noExclamation(page, 'the contact dialog');
  await page.keyboard.press('Escape');
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'New organization' }).click();
  await noExclamation(page, 'the organization dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('row').nth(1).getByRole('button', { name: /^Delete/ }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await noExclamation(page, 'the delete dialog');
});

test('when the server stops answering, a banner says so, and goes once it is back', async ({ page, consoleProblems }) => {
  await page.goto('/deals');
  await settled(page);
  await page.route('**/api/**', (route) => route.abort('connectionrefused'));
  await page.getByRole('button', { name: /^Value/ }).click();
  const banner = page.getByRole('alert').filter({ hasText: /server/i });
  await expect(banner).toBeVisible();
  await noExclamation(page, 'the server-down banner');
  await page.unroute('**/api/**');
  await page.getByRole('button', { name: /^Value/ }).click();
  await expect(banner).toBeHidden({ timeout: 15_000 });
  // The refused connections are this test's own doing.
  const own = consoleProblems.filter((p) => p.includes('ERR_CONNECTION_REFUSED'));
  own.forEach((p) => consoleProblems.splice(consoleProblems.indexOf(p), 1));
});
