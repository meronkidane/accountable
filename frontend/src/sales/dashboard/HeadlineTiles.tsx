// The four headline figures, on the brand's colors in the brand's order (DASH-1, section 4).
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, money, monthName } from '../../lib/format';
import { Skeleton } from '../../ui/Skeleton';
import type { DashboardData } from './api';

const TILES = [
  'bg-green text-ink',
  'bg-marigold text-ink',
  'bg-coral text-ink',
  'bg-cerulean-text text-white',
] as const;

function Tile({ tone, label, figure, under }: { tone: string; label: string; figure: ReactNode; under: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col rounded-panel px-6 pt-6 pb-6 ${tone}`}>
      <dt className="text-list font-medium">{label}</dt>
      <dd className="num mt-4 text-figure font-medium tracking-[-0.02em] break-words">{figure}</dd>
      <dd className="mt-2 text-small">{under}</dd>
    </div>
  );
}

/** Last month's figure on a white pill, with an arrow for the direction of the change. */
function LastMonth({ month, now, then, show }: { month: string; now: number; then: number; show: (n: number) => string }) {
  const Arrow = now > then ? ArrowUp : now < then ? ArrowDown : Minus;
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-white px-2.5 font-semibold text-ink">
      <Arrow aria-hidden size={13} strokeWidth={2.25} />
      <span className="sr-only">Last month, </span>
      {month} <span className="num">{show(then)}</span>
    </span>
  );
}

export function HeadlineTiles({ data }: { data: DashboardData | undefined }) {
  if (!data) {
    return (
      <div aria-hidden className="grid gap-4 sm:grid-cols-2 wide:grid-cols-4">
        {TILES.map((t) => (
          <Skeleton key={t} className="h-[9.75rem] rounded-panel" />
        ))}
      </div>
    );
  }
  const last = new Date(`${data.today.slice(0, 7)}-01T12:00:00`);
  last.setMonth(last.getMonth() - 1);
  const lastName = monthName(last, 'long');
  return (
    <dl aria-label="Headline figures" className="grid gap-4 sm:grid-cols-2 wide:grid-cols-4">
      <Tile
        tone={TILES[0]}
        label="Revenue won this month"
        figure={money(data.this_month.revenue)}
        under={<LastMonth month={lastName} now={data.this_month.revenue} then={data.last_month.revenue} show={money} />}
      />
      <Tile
        tone={TILES[1]}
        label="Deals won this month"
        figure={count(data.this_month.deals)}
        under={<LastMonth month={lastName} now={data.this_month.deals} then={data.last_month.deals} show={count} />}
      />
      <Tile
        tone={TILES[2]}
        label="Open pipeline"
        figure={money(data.open.value)}
        under={`${count(data.open.count)} open ${data.open.count === 1 ? 'deal' : 'deals'}`}
      />
      <Tile tone={TILES[3]} label="Expected revenue" figure={money(data.open.expected)} under="Value times probability of close" />
    </dl>
  );
}
