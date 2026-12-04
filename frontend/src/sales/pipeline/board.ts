// The board's data, as pure functions: moving a card, working out `after_id` from where it landed,
// and the column and board totals (PIPE-6), so they change the moment a card moves.
import { expectedRevenue, STAGE, STAGES, type StageKey } from '../stages';
import type { CardData, PipelineData } from './api';

export type Columns = Record<StageKey, CardData[]>;

export function columnsOf(data: PipelineData): Columns {
  const out = Object.fromEntries(STAGES.map((s) => [s.key, [] as CardData[]])) as Columns;
  for (const col of data.columns) out[col.stage as StageKey] = col.cards;
  return out;
}

export function findCard(columns: Columns, id: number): { stage: StageKey; index: number; card: CardData } | null {
  for (const s of STAGES) {
    const index = columns[s.key].findIndex((c) => c.id === id);
    if (index >= 0) return { stage: s.key, index, card: columns[s.key][index] };
  }
  return null;
}

/** The card as it will be once it's in another stage, following the STAGE rules. */
export function inStage(card: CardData, from: StageKey, to: StageKey, today: string): CardData {
  if (from === to) return card;
  const open = STAGE[to].open;
  return {
    ...card,
    probability: STAGE[to].probability,
    close_date: open ? card.close_date : today,
    lost_reason: to === 'lost' ? card.lost_reason : null,
    is_late: open && card.close_date < today,
  };
}

/** Moves a card to a place in a column. Returns new columns; the old ones are left as they were. */
export function moveCard(columns: Columns, id: number, to: StageKey, index: number, today: string): Columns {
  const found = findCard(columns, id);
  if (!found) return columns;
  const next = { ...columns };
  const source = [...columns[found.stage]];
  source.splice(found.index, 1);
  next[found.stage] = source;
  const target = found.stage === to ? source : [...columns[to]];
  const at = Math.max(0, Math.min(index, target.length));
  target.splice(at, 0, inStage(found.card, found.stage, to, today));
  next[to] = target;
  return next;
}

/** The ID of the card just above the moved card, or null when it's at the top (3.3). */
export function afterIdFor(columns: Columns, id: number): number | null {
  const found = findCard(columns, id);
  if (!found || found.index === 0) return null;
  return columns[found.stage][found.index - 1].id;
}

export interface ColumnTotals {
  count: number;
  value: number;
  expected: number | null;
}

export function columnTotals(cards: CardData[], stage: StageKey): ColumnTotals {
  return {
    count: cards.length,
    value: cards.reduce((sum, c) => sum + c.value, 0),
    expected: STAGE[stage].open ? expectedRevenue(cards) : null,
  };
}

export function boardTotals(columns: Columns) {
  const open = STAGES.filter((s) => s.open).flatMap((s) => columns[s.key]);
  return {
    open_count: open.length,
    open_value: open.reduce((sum, c) => sum + c.value, 0),
    open_expected: expectedRevenue(open),
  };
}

/** The pipeline's data after a move, with every total worked out again. */
export function withMove(data: PipelineData, id: number, to: StageKey, index: number): PipelineData {
  const columns = moveCard(columnsOf(data), id, to, index, data.today);
  return rebuild(data, columns);
}

export function rebuild(data: PipelineData, columns: Columns): PipelineData {
  return {
    ...data,
    columns: STAGES.map((s) => ({ stage: s.key, cards: columns[s.key], ...columnTotals(columns[s.key], s.key) })),
    ...boardTotals(columns),
  };
}
