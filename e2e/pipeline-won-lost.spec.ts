// Criterion 4, STAGE-4, STAGE-5: winning, losing, and adding a deal in a column.
import { api, expect, test } from './fixtures';
import { drag } from './helpers/drag';
import { card, cards, column, names } from './pipeline-helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline');
  await expect(cards(page, 'New').first()).toBeVisible();
});

test('Won sets today as the close date, says so, and makes the contact a customer', async ({ page }) => {
  const { today } = await api<{ today: string }>(page, '/api/health');
  const name = (await names(page, 'New'))[0];
  const deals = await api<{ items: { id: number; contact: { id: number; name: string } }[] }>(page, `/api/deals?q=${encodeURIComponent(name)}`);
  const contact = deals.items[0].contact;
  await drag(page, card(page, name), column(page, 'Won'), 'top');
  await expect(page.getByText(`${name} won.`).first()).toBeVisible();
  const shown = new Date(`${today}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  await expect(card(page, name)).toContainText(`Closed ${shown}`);
  await expect(card(page, name)).toContainText('$');
  await page.waitForLoadState('networkidle');
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('main')).toContainText('Customer');
});

test('Lost asks for the reason, and Cancel leaves the card where it was', async ({ page }) => {
  const [first, second] = await names(page, 'Proposal');
  await drag(page, card(page, first), column(page, 'Lost'), 'top');
  const dialog = page.getByRole('dialog', { name: `Why was ${first} lost?` });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect((await names(page, 'Proposal'))[0]).toBe(first);
  expect(await names(page, 'Lost')).not.toContain(first);
  await expect(page.locator('[data-exiting]')).toHaveCount(0);

  await drag(page, card(page, second), column(page, 'Lost'), 'top');
  const again = page.getByRole('dialog', { name: `Why was ${second} lost?` });
  await again.getByRole('button', { name: 'Mark as lost' }).click();
  await expect(again.getByText('Choose why the deal was lost.')).toBeVisible();
  await again.getByText('Timing', { exact: true }).click();
  await again.getByRole('button', { name: 'Mark as lost' }).click();
  await expect.poll(() => names(page, 'Lost')).toContain(second);
  await expect(card(page, second)).toContainText('Timing');
});

test('Add deal in a column starts at that stage, and lands at the top', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal to Negotiation' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /Stage/ })).toContainText('Negotiation');
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Lighthouse renewal');
  await dialog.getByRole('textbox', { name: /^Value/ }).fill('22000');
  await dialog.getByRole('combobox', { name: /Organization/ }).fill('Northfield');
  await page.getByRole('option', { name: /Northfield Freight/ }).first().click();
  await dialog.getByRole('combobox', { name: /Main contact/ }).click();
  await page.getByRole('option').first().click();
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await names(page, 'Negotiation'))[0]).toBe('Lighthouse renewal');
  await expect(card(page, 'Lighthouse renewal')).toContainText('$22,000');
});
