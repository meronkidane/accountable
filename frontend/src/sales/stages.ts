// Stage and status names, order, colors and usual probabilities. These match backend/sales/rules.py,
// and backend/tests/sales/test_stages_match_frontend.py fails if they drift apart.

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type StatusKey = 'lead' | 'qualified' | 'customer';
export type LostReason = 'price' | 'timing' | 'competitor' | 'no_decision' | 'other';

export interface Stage {
  key: StageKey;
  name: string;
  probability: number;
  open: boolean;
  /** The brand color, for bars and large areas */
  fill: string;
  /** The strong shade, for dots, lines and outlines */
  mark: string;
  /** The tint, for badges and column headings */
  tint: string;
}

export const STAGES: readonly Stage[] = [
  { key: 'new', name: 'New', probability: 10, open: true, fill: '#6A8994', mark: '#6A8994', tint: '#CDD8DB' },
  { key: 'qualified', name: 'Qualified', probability: 25, open: true, fill: '#FFC145', mark: '#B48100', tint: '#FFF5E1' },
  { key: 'proposal', name: 'Proposal', probability: 50, open: true, fill: '#118AB2', mark: '#118AB2', tint: '#D9ECF3' },
  { key: 'negotiation', name: 'Negotiation', probability: 75, open: true, fill: '#F78C6B', mark: '#D46D4D', tint: '#FEEDE7' },
  { key: 'won', name: 'Won', probability: 100, open: false, fill: '#06D6A0', mark: '#009D75', tint: '#D7F8F0' },
  { key: 'lost', name: 'Lost', probability: 0, open: false, fill: '#EF476F', mark: '#EF476F', tint: '#FCE2E8' },
];

export const STAGE: Record<StageKey, Stage> = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<
  StageKey,
  Stage
>;
export const OPEN_STAGES = STAGES.filter((s) => s.open);

export function isOpen(stage: StageKey): boolean {
  return STAGE[stage].open;
}

export interface Status {
  key: StatusKey;
  name: string;
  plural: string;
  mark: string;
  tint: string;
}

export const STATUSES: readonly Status[] = [
  { key: 'lead', name: 'Lead', plural: 'Leads', mark: '#6A8994', tint: '#CDD8DB' },
  { key: 'qualified', name: 'Qualified', plural: 'Qualified', mark: '#B48100', tint: '#FFF5E1' },
  { key: 'customer', name: 'Customer', plural: 'Customers', mark: '#009D75', tint: '#D7F8F0' },
];
export const STATUS: Record<StatusKey, Status> = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<
  StatusKey,
  Status
>;

export const LOST_REASONS: readonly { key: LostReason; name: string }[] = [
  { key: 'price', name: 'Price' },
  { key: 'timing', name: 'Timing' },
  { key: 'competitor', name: 'Competitor' },
  { key: 'no_decision', name: 'No decision' },
  { key: 'other', name: 'Other' },
];
export const LOST_REASON: Record<LostReason, string> = Object.fromEntries(
  LOST_REASONS.map((r) => [r.key, r.name]),
) as Record<LostReason, string>;

/** Value × probability ÷ 100, summed, then rounded half up to whole dollars, as the backend does. */
export function expectedRevenue(deals: { value: number; probability: number }[]): number {
  const total = deals.reduce((sum, d) => sum + d.value * d.probability, 0);
  return Math.floor((total + 50) / 100);
}
