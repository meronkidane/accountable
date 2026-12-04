// PERF-1, criterion 9: with the large dataset, every screen loads and every search and sort answers within a second.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { screens, settled, shown } from './screens';

test.use({ dataset: 'large' });
test.setTimeout(120_000);

async function timed(page: Page, action: () => Promise<unknown>): Promise<number> {
  const start = Date.now();
  await action();
  return Date.now() - start;
}

/** Moves to another screen inside the open app, as following a link does. */
async function visit(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

test('every screen loads within a second', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  for (const s of [...(await screens(page)).slice(1), { path: '/', title: 'Dashboard' }]) {
    const ms = await timed(page, async () => {
      await visit(page, s.path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.title);
      await shown(page);
    });
    expect(ms, `${s.path} took ${ms} ms`).toBeLessThan(1000);
  }
});

test('every search and sort answers within a second', async ({ page }) => {
  for (const [path, box, sorts] of [
    ['/deals', 'Search deals', ['Value', 'Stage', 'Close date']],
    ['/contacts', 'Search contacts', ['Organization', 'Status']],
    ['/organizations', 'Search organizations', ['Industry', 'Open deals']],
  ] as const) {
    await page.goto(path);
    await settled(page);
    const search = await timed(page, async () => {
      const response = page.waitForResponse((r) => r.url().includes('q=an') && r.ok());
      await page.getByRole('searchbox', { name: box }).fill('an');
      await response;
      await shown(page);
    });
    // The search waits 200 ms after the last key before asking, as it should.
    expect(search, `searching ${path} took ${search} ms`).toBeLessThan(1000 + 200);
    for (const heading of sorts) {
      const ms = await timed(page, async () => {
        const response = page.waitForResponse((r) => r.url().includes('sort=') && r.ok());
        await page.getByRole('button', { name: new RegExp(`^${heading}`) }).click();
        await response;
        await shown(page);
      });
      expect(ms, `sorting ${path} by ${heading} took ${ms} ms`).toBeLessThan(1000);
    }
  }
  const global = await timed(page, async () => {
    await page.getByRole('combobox', { name: /Search/ }).fill('north');
    await page.getByRole('group').first().waitFor();
  });
  expect(global, `search everywhere took ${global} ms`).toBeLessThan(1000 + 200);
});

test('dragging on the board stays smooth with the large dataset', async ({ page }) => {
  await page.goto('/pipeline');
  await settled(page);
  const first = page.getByRole('list', { name: 'New deals' }).locator('li[data-card]').first();
  const name = await first.locator('a').innerText();
  const ms = await timed(page, async () => {
    const { drag } = await import('./helpers/drag');
    await drag(page, first, page.getByRole('list', { name: 'Proposal deals' }), 'top');
    await expect(page.getByRole('list', { name: 'Proposal deals' }).getByRole('link', { name, exact: true })).toBeVisible();
  });
  expect(ms, `a drag across the board took ${ms} ms`).toBeLessThan(2500);
});
