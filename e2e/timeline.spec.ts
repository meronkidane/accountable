// Criterion 5, ACT-1 to ACT-4: logging activities on a deal and seeing them on its main contact too.
import type { Page } from '@playwright/test';
import { api, expect, test } from './fixtures';

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' });
const entries = (page: Page) => timeline(page).getByRole('listitem');

async function log(page: Page, type: 'Note' | 'Call' | 'Email', text: string, followUp?: string) {
  const form = page.getByRole('form', { name: 'Log an activity' });
  await form.getByText(type, { exact: true }).click();
  await form.getByRole('textbox', { name: /Description/ }).fill(text);
  if (followUp) await form.getByLabel('Follow-up date').fill(followUp);
  await form.getByRole('button', { name: `Log ${type.toLowerCase()}` }).click();
  await expect(entries(page).first()).toContainText(text);
}

test('log a note, call and email; newest first on the deal and its main contact', async ({ page }) => {
  const list = await api<{ items: { id: number; contact: { id: number } }[] }>(page, '/api/deals?filter=proposal&page_size=1');
  const deal = list.items[0];
  await page.goto(`/deals/${deal.id}`);
  await log(page, 'Note', 'Wants a pilot in two depots first.');
  await log(page, 'Call', 'Talked through the rollout timing.', '2027-01-15');
  await log(page, 'Email', 'Sent the revised quote.');
  await expect(entries(page).nth(0)).toContainText('Sent the revised quote.');
  await expect(entries(page).nth(1)).toContainText('Talked through the rollout timing.');
  await expect(entries(page).nth(1)).toContainText('Follow up by Jan 15');
  await expect(entries(page).nth(2)).toContainText('Wants a pilot in two depots first.');
  await expect(timeline(page)).toContainText('Moved from');

  await page.goto(`/contacts/${deal.contact.id}`);
  await expect(entries(page).nth(0)).toContainText('Sent the revised quote.');
  await expect(entries(page).nth(2)).toContainText('Wants a pilot in two depots first.');
});

test('edit an activity; delete asks first, and Cancel keeps it', async ({ page }) => {
  const list = await api<{ items: { id: number }[] }>(page, '/api/deals?filter=negotiation&page_size=1');
  await page.goto(`/deals/${list.items[0].id}`);
  await log(page, 'Note', 'Draft note');
  await entries(page).first().getByRole('button', { name: /^Actions for note: Draft note/ }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit activity' });
  await edit.getByRole('textbox', { name: /Description/ }).fill('Final note');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(entries(page).first()).toContainText('Final note');

  await entries(page).first().getByRole('button', { name: /^Actions for note: Final note/ }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete this activity?' });
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(entries(page).first()).toContainText('Final note');

  await entries(page).first().getByRole('button', { name: /^Actions for note: Final note/ }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /^Delete/ }).click();
  await expect(timeline(page).getByText('Final note')).toHaveCount(0);
});

test('mark a follow-up done in the timeline, and undo it', async ({ page }) => {
  const list = await api<{ items: { id: number }[] }>(page, '/api/deals?filter=qualified&page_size=1');
  await page.goto(`/deals/${list.items[0].id}`);
  await log(page, 'Call', 'Check the budget sign-off', '2027-02-01');
  const done = entries(page).first().getByRole('checkbox', { name: /^Done: Check the budget/ });
  await done.locator('xpath=ancestor::label').click();
  await expect(done).toBeChecked();
  await page.reload();
  await expect(entries(page).first().getByRole('checkbox', { name: /^Done: Check the budget/ })).toBeChecked();
  await entries(page).first().getByRole('checkbox', { name: /^Done: Check the budget/ }).locator('xpath=ancestor::label').click();
  await expect(entries(page).first().getByRole('checkbox', { name: /^Done: Check the budget/ })).not.toBeChecked();
});
