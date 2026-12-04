// SRCH: the top-bar search, on every screen.
import { expect, test } from './fixtures';
import { screens } from './screens';

const box = (page: import('@playwright/test').Page) => page.getByRole('combobox', { name: /Search/ });

test('finds each kind of record and opens it, from every screen', async ({ page }) => {
  const all = await screens(page);
  const targets = [
    { q: 'Northfield', group: 'Organizations', name: 'Northfield Freight', url: /\/organizations\/\d+$/ },
    { q: 'Northfield', group: 'Deals', name: /^Northfield Freight/, url: /\/deals\/\d+$/ },
  ];
  for (const [i, s] of all.entries()) {
    await page.goto(s.path);
    const t = targets[i % targets.length];
    await box(page).fill(t.q);
    const group = page.getByRole('group', { name: t.group });
    await group.getByRole('option', { name: t.name }).first().click();
    await expect(page).toHaveURL(t.url);
  }
});

test('finds a contact by name, with the keyboard', async ({ page }) => {
  const c = (await (await page.request.get('http://127.0.0.1:8001/api/contacts?page_size=1')).json()).items[0];
  await page.goto('/deals');
  await page.getByRole('heading', { level: 1, name: 'Deals' }).waitFor();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(box(page)).toBeFocused();
  await page.keyboard.type(c.name);
  await expect(page.getByRole('group', { name: 'Contacts' })).toBeVisible();
  let found = false;
  for (let i = 0; i < 12 && !found; i++) {
    await page.keyboard.press('ArrowDown');
    found = (await page.getByRole('option', { selected: true }).innerText()).startsWith(c.name);
  }
  expect(found).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/contacts/${c.id}$`));
});

test('Show all opens the table with the search filled in', async ({ page }) => {
  await page.goto('/');
  await box(page).fill('a');
  const showAll = page.getByRole('option', { name: /^Show all \d+ contacts$/ });
  await showAll.click();
  await expect(page).toHaveURL(/\/contacts\?q=a$/);
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('a');
});

test('says when nothing matches', async ({ page }) => {
  await page.goto('/');
  await box(page).fill('zzqx');
  await expect(page.getByRole('banner').getByText('Nothing matches "zzqx".')).toBeVisible();
  await expect(page.locator('[aria-live]').filter({ hasText: 'Nothing matches "zzqx".' })).toHaveCount(1);
});
