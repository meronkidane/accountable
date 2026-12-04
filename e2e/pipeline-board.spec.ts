// PIPE-1, PIPE-2, STAGE-8: what the board shows.
import { api, expect, test } from './fixtures';
import { card, cards, column } from './pipeline-helpers';

interface Pipeline {
  today: string;
  columns: { stage: string; count: number; value: number; expected: number | null; cards: { id: number; name: string; close_date: string; is_late: boolean; value: number; organization: { name: string } }[] }[];
}
const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
const NAMES: Record<string, string> = { new: 'New', qualified: 'Qualified', proposal: 'Proposal', negotiation: 'Negotiation', won: 'Won', lost: 'Lost' };

test('cards and headings show the figures from the data', async ({ page, checkA11y }) => {
  await page.goto('/pipeline');
  const data = await api<Pipeline>(page, '/api/pipeline');
  for (const col of data.columns) {
    const name = NAMES[col.stage];
    const heading = page.getByRole('region', { name: new RegExp(`^${name}`) }).locator('header');
    await expect(heading).toContainText(usd(col.value));
    await expect(heading).toContainText(`${col.count} deals`);
    if (col.expected == null) await expect(heading).toContainText('Last 30 days');
    else await expect(heading).toContainText(`Expected ${usd(col.expected)}`);
    await expect(cards(page, name)).toHaveCount(col.cards.length);
  }
  const late = data.columns.flatMap((c) => c.cards).find((c) => c.is_late)!;
  const lateCard = card(page, late.name);
  await expect(lateCard.getByRole('link', { name: late.name })).toHaveAttribute('href', /\/deals\/\d+$/);
  await expect(lateCard).toContainText(late.organization.name);
  await expect(lateCard).toContainText(usd(late.value));
  await expect(lateCard).toContainText('Late');
  const onTime = data.columns.find((c) => c.stage === 'new')!.cards.find((c) => !c.is_late)!;
  await expect(card(page, onTime.name)).not.toContainText('Late');
  await checkA11y();
});

test('Won and Lost hold only the last 30 days', async ({ page }) => {
  const data = await api<Pipeline>(page, '/api/pipeline');
  const since = new Date(`${data.today}T12:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 30);
  for (const stage of ['won', 'lost']) {
    for (const c of data.columns.find((col) => col.stage === stage)!.cards) {
      expect(c.close_date >= since.toISOString().slice(0, 10)).toBeTruthy();
    }
  }
  const all = await api<{ total: number }>(page, '/api/deals?filter=won&page_size=1');
  expect(all.total).toBeGreaterThan(data.columns.find((c) => c.stage === 'won')!.cards.length);
});

test('an empty column says "No deals" and keeps its Add deal button', async ({ page }) => {
  await page.request.post('http://127.0.0.1:8001/api/test/reset', { data: { dataset: 'empty' } });
  await page.goto('/pipeline');
  for (const name of Object.values(NAMES)) {
    const region = page.getByRole('region', { name: new RegExp(`^${name}`) });
    await expect(region).toContainText('No deals');
    await expect(region.getByRole('button', { name: `Add deal to ${name}` })).toBeVisible();
  }
  await expect(column(page, 'New')).toBeVisible();
});
