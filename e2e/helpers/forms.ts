import type { Locator, Page } from '@playwright/test';

export async function chooseOption(page: Page, box: Locator, typed: string, option: string | RegExp) {
  await box.fill(typed);
  await page.getByRole('option', { name: option }).first().click();
}

export async function chooseFirst(page: Page, box: Locator) {
  await box.click();
  await page.getByRole('option').first().click();
}

/** Fills the deal form for an organization, choosing its first contact. */
export async function fillDeal(page: Page, dialog: Locator, d: { name: string; value: string; organization?: string }) {
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(d.name);
  await dialog.getByRole('textbox', { name: /^Value/ }).fill(d.value);
  if (d.organization) await chooseOption(page, dialog.getByRole('combobox', { name: /Organization/ }), d.organization.slice(0, 8), new RegExp(d.organization));
  const contact = dialog.getByRole('combobox', { name: /Main contact/ });
  if (!(await contact.inputValue())) await chooseFirst(page, contact);
}

export const rows = (page: Page) => page.getByRole('table').getByRole('row');
export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
export async function firstColumn(page: Page): Promise<string[]> {
  return page.getByRole('table').locator('tbody tr').locator('th, td').first().allInnerTexts();
}
