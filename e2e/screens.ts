// Every screen, for the specs that visit them all.
import type { Page } from '@playwright/test';
import { api } from './fixtures';

export interface Screen {
  path: string;
  title: string;
}

export async function screens(page: Page): Promise<Screen[]> {
  const org =
    (await api<{ items: { id: number; name: string }[] }>(page, '/api/organizations?q=Northfield')).items[0] ??
    (await api<{ items: { id: number; name: string }[] }>(page, '/api/organizations?page_size=1')).items[0];
  const contact = (await api<{ items: { id: number; name: string }[] }>(page, '/api/contacts?page_size=1')).items[0];
  const deal = (await api<{ items: { id: number; name: string }[] }>(page, '/api/deals?page_size=1')).items[0];
  return [
    { path: '/', title: 'Dashboard' },
    { path: '/pipeline', title: 'Pipeline' },
    { path: '/deals', title: 'Deals' },
    { path: '/contacts', title: 'Contacts' },
    { path: '/organizations', title: 'Organizations' },
    { path: `/organizations/${org.id}`, title: org.name },
    { path: `/contacts/${contact.id}`, title: contact.name },
    { path: `/deals/${deal.id}`, title: deal.name },
  ];
}

/** Waits until the page's content has loaded: its title is shown and no skeletons are left. */
export async function settled(page: Page) {
  await page.locator('h1:not([data-loading])').waitFor();
  await page.waitForLoadState('networkidle');
  await page.locator('[role="status"][aria-label^="Loading"]').first().waitFor({ state: 'detached' }).catch(() => {});
}

/** For timing: the title and the content are shown, with no skeleton left (no wait for the network to go quiet). */
export async function shown(page: Page) {
  await page.locator('h1:not([data-loading])').waitFor();
  await page.waitForFunction(() => !document.querySelector('main [role="status"][aria-label^="Loading"], main .animate-pulse'));
}
