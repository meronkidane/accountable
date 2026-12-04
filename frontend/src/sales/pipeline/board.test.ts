import type { CardData, PipelineData } from './api';
import { afterIdFor, columnsOf, findCard, moveCard, withMove } from './board';

const TODAY = '2026-12-03';
const card = (id: number, value: number, probability: number, close = '2027-01-01'): CardData => ({
  id,
  name: `Deal ${id}`,
  organization: { id: 1, name: 'Org' },
  contact_id: 1,
  value,
  probability,
  close_date: close,
  lost_reason: null,
  is_late: false,
});

function data(): PipelineData {
  const cols: Record<string, CardData[]> = {
    new: [card(1, 1000, 10), card(2, 2000, 10), card(3, 3000, 10)],
    qualified: [card(4, 4000, 25)],
    proposal: [],
    negotiation: [card(5, 10_000, 80, '2026-11-01')],
    won: [],
    lost: [],
  };
  const base = { today: TODAY, columns: [], open_count: 0, open_value: 0, open_expected: 0 } as PipelineData;
  return withMove({ ...base, columns: Object.entries(cols).map(([stage, cards]) => ({ stage, cards, count: 0, value: 0, expected: null })) } as PipelineData, 1, 'new', 0);
}

const ids = (d: PipelineData, stage: string) => d.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id);
const col = (d: PipelineData, stage: string) => d.columns.find((c) => c.stage === stage)!;

describe('the board (PIPE-6)', () => {
  it('moves a card within a column', () => {
    const d = withMove(data(), 1, 'new', 2);
    expect(ids(d, 'new')).toEqual([2, 3, 1]);
    expect(afterIdFor(columnsOf(d), 1)).toBe(3);
  });

  it('moves a card across columns, taking the stage probability', () => {
    const d = withMove(data(), 2, 'qualified', 1);
    expect(ids(d, 'new')).toEqual([1, 3]);
    expect(ids(d, 'qualified')).toEqual([4, 2]);
    expect(findCard(columnsOf(d), 2)!.card.probability).toBe(25);
  });

  it('works out after_id for top, middle and bottom', () => {
    const cols = columnsOf(data());
    expect(afterIdFor(moveCard(cols, 4, 'new', 0, TODAY), 4)).toBeNull();
    expect(afterIdFor(moveCard(cols, 4, 'new', 1, TODAY), 4)).toBe(1);
    expect(afterIdFor(moveCard(cols, 4, 'new', 3, TODAY), 4)).toBe(3);
  });

  it('recomputes column and board totals after each move', () => {
    const before = data();
    expect([col(before, 'new').count, col(before, 'new').value, col(before, 'new').expected]).toEqual([3, 6000, 600]);
    expect([before.open_count, before.open_value, before.open_expected]).toEqual([5, 20_000, 9_600]);

    const won = withMove(before, 3, 'won', 0);
    expect([col(won, 'new').count, col(won, 'new').value, col(won, 'new').expected]).toEqual([2, 3000, 300]);
    expect([col(won, 'won').count, col(won, 'won').value, col(won, 'won').expected]).toEqual([1, 3000, null]);
    expect([won.open_count, won.open_value, won.open_expected]).toEqual([4, 17_000, 9_300]);
    const moved = findCard(columnsOf(won), 3)!.card;
    expect([moved.probability, moved.close_date]).toEqual([100, TODAY]);
  });

  it('an open deal moved to another open stage stays late', () => {
    const d = withMove(data(), 5, 'qualified', 0);
    expect(findCard(columnsOf(d), 5)!.card.is_late).toBe(true);
  });

  it('undoing a move restores the board exactly', () => {
    const before = data();
    const snapshot = structuredClone(before);
    const after = withMove(before, 1, 'proposal', 0);
    expect(after).not.toEqual(before);
    expect(before).toEqual(snapshot);
  });
});
