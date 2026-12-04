// Every test: fresh data, no requests to other sites, and any console error or warning fails it.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export const API = 'http://127.0.0.1:8001';
type Dataset = 'sample' | 'large' | 'empty';

// Chrome logs every 4xx answer as an error. A refused change (409) or invalid input (422) is an
// expected answer the page handles and shows in words, so those two aren't counted.
const EXPECTED = [/status of 409/, /status of 422/];

export const test = base.extend<{ dataset: Dataset; consoleProblems: string[]; checkA11y: (page?: Page) => Promise<void> }>({
  dataset: ['sample', { option: true }],
  consoleProblems: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, request, dataset, consoleProblems }, use) => {
    const reset = await request.post(`${API}/api/test/reset`, { data: { dataset }, timeout: 60_000 });
    expect(reset.status()).toBe(204);
    await page.route('**/*', (route) => {
      const host = new URL(route.request().url()).hostname;
      return host === 'localhost' || host === '127.0.0.1' ? route.continue() : route.abort();
    });
    page.on('console', (msg) => {
      if (msg.type() !== 'error' && msg.type() !== 'warning') return;
      const text = msg.text();
      if (EXPECTED.some((re) => re.test(text))) return;
      consoleProblems.push(`${msg.type()}: ${text}`);
    });
    page.on('pageerror', (error) => consoleProblems.push(`page error: ${error.message}`));
    await use(page);
    expect(consoleProblems, 'console errors and warnings').toEqual([]);
  },
  checkA11y: async ({ page }, use) => {
    await use(async (target = page) => {
      // Dialogs and popups fade in; measure contrast once they have.
      await target.locator('[data-entering], [data-exiting]').first().waitFor({ state: 'detached' }).catch(() => {});
      await target.waitForTimeout(250);
      const results = await new AxeBuilder({ page: target })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const problems = results.violations.map(
        (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')})`,
      );
      expect(problems, 'axe problems').toEqual([]);
    });
  },
});

export { expect };

export async function today(page: Page): Promise<string> {
  const r = await page.request.get(`${API}/api/health`);
  return (await r.json()).today;
}

export async function api<T = unknown>(page: Page, path: string): Promise<T> {
  const r = await page.request.get(`${API}${path}`);
  expect(r.ok()).toBeTruthy();
  return r.json();
}
