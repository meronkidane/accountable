import type { Page } from '@playwright/test';

export const column = (page: Page, name: string) => page.getByRole('list', { name: `${name} deals` });
export const cards = (page: Page, name: string) => column(page, name).locator('li[data-card]');
export const card = (page: Page, deal: string) =>
  page.locator('li[data-card]').filter({ has: page.getByRole('link', { name: deal, exact: true }) });

export async function names(page: Page, stage: string): Promise<string[]> {
  // textContent, not innerText: cards scrolled out of view skip rendering, and innerText reads them as empty.
  return cards(page, stage).locator('a').evaluateAll((links) => links.map((a) => a.textContent?.trim() ?? ''));
}
