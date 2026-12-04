// A11Y-3, A11Y-5: landmarks, names, one h1, and changes spoken through the polite live region.
import { api, expect, test } from './fixtures';
import { row } from './helpers/forms';
import { screens, settled } from './screens';

const announcer = (page: import('@playwright/test').Page) => page.getByTestId('announcer');

test('every screen has the landmarks, one top-level heading, and a name on every control', async ({ page }) => {
  for (const s of await screens(page)) {
    await page.goto(s.path);
    await settled(page);
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="combobox"]')]
        .filter((el) => el.offsetParent !== null || el.getAttribute('type') === 'checkbox')
        .filter((el) => {
          const name = (el.getAttribute('aria-label') ?? '') || (el.getAttribute('aria-labelledby') ? 'x' : '') || el.textContent?.trim() || (el as HTMLInputElement).labels?.[0]?.textContent?.trim() || el.getAttribute('title');
          return !name;
        })
        .map((el) => el.outerHTML.slice(0, 100)),
    );
    expect(unnamed, `${s.path}: controls with no name`).toEqual([]);
  }
});

test('saves, deletes, moves and errors are announced', async ({ page }) => {
  await page.goto('/organizations');
  await settled(page);
  await page.getByRole('button', { name: 'New organization' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Echo Labs');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(announcer(page)).toHaveText('Organization added.');

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Echo Labs');
  await expect(announcer(page)).toHaveText('1 organization found.');
  await row(page, 'Echo Labs').getByRole('button', { name: 'Delete Echo Labs' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete organization' }).click();
  await expect(announcer(page)).toHaveText(/deleted\.$/);

  await page.goto('/pipeline');
  await settled(page);
  const name = await page.getByRole('list', { name: 'New deals' }).locator('li a').first().innerText();
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).click();
  await page.getByRole('menuitem', { name: 'Qualified' }).click();
  await expect(announcer(page)).toHaveText(`${name} moved to Qualified.`);

  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'Try again.', blockers: [] }) }),
  );
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).click();
  await page.getByRole('menuitem', { name: 'Proposal' }).click();
  await expect(announcer(page)).toContainText(`${name} couldn't be moved.`);
});

test('a filter announces the number of results', async ({ page }) => {
  const late = await api<{ total: number }>(page, '/api/deals?filter=late&page_size=1');
  await page.goto('/deals');
  await settled(page);
  await page.getByRole('button', { name: / Show$/ }).click();
  await page.getByRole('option', { name: 'Late', exact: true }).click();
  await expect(announcer(page)).toHaveText(`${late.total} deals found.`);
});

test('stages, statuses, Late and Overdue are written in words', async ({ page }) => {
  await page.goto('/deals');
  await settled(page);
  const text = await page.getByRole('table').innerText();
  for (const word of ['Late']) expect(text).toContain(word);
  expect(text).toMatch(/New|Qualified|Proposal|Negotiation|Won|Lost/);
  await page.goto('/contacts');
  await settled(page);
  expect(await page.getByRole('table').innerText()).toMatch(/Lead|Qualified|Customer/);
  await page.goto('/');
  await settled(page);
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toContainText('Overdue');
});
