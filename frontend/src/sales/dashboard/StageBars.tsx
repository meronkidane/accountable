// The open pipeline by stage: a bar per open stage in its stage fill, with its figures beside it (DASH-4).
import { count, money } from '../../lib/format';
import { ChartPanel } from '../../ui/ChartPanel';
import { Dot } from '../../ui/Badge';
import { STAGE } from '../stages';
import type { DashboardData } from './api';

type Row = DashboardData['by_stage'][number];

export function stageSummary(rows: Row[]): string {
  const top = [...rows].sort((a, b) => b.value - a.value)[0];
  if (!top || top.value === 0) return 'Open pipeline by stage. There are no open deals.';
  return `Open pipeline by stage. The most value is in ${STAGE[top.stage].name}, ${money(top.value)} from ${count(top.count)} ${top.count === 1 ? 'deal' : 'deals'}.`;
}

export function StageBars({ rows, open }: { rows: Row[]; open: DashboardData['open'] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ChartPanel
      title="Open pipeline by stage"
      subtitle={
        <>
          {count(open.count)} deals, <span className="num">{money(open.expected)}</span> expected
        </>
      }
      summary={stageSummary(rows)}
      table={{
        columns: [{ label: 'Stage' }, { label: 'Value', numeric: true }, { label: 'Deals', numeric: true }, { label: 'Expected revenue', numeric: true }],
        rows: rows.map((r) => ({ key: r.stage, cells: [STAGE[r.stage].name, money(r.value), count(r.count), money(r.expected)] })),
      }}
    >
      <ul className="space-y-6">
        {rows.map((r) => {
          const s = STAGE[r.stage];
          return (
            <li key={r.stage} className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)_11.5rem]">
              <span className="flex items-center gap-2 text-list font-medium">
                <Dot color={s.mark} />
                {s.name}
              </span>
              <svg aria-hidden className="h-[1.375rem] w-full" viewBox="0 0 100 22" preserveAspectRatio="none">
                <rect x={0} y={0} height={22} width={Math.max(r.value > 0 ? 1 : 0, (r.value / max) * 100)} rx={1.5} fill={s.fill} />
              </svg>
              <span className="col-start-2 text-small sm:col-start-3">
                <span className="num block font-medium text-ink">{money(r.value)}</span>
                <span className="block text-ink-muted">
                  {count(r.count)} {r.count === 1 ? 'deal' : 'deals'}, <span className="num">{money(r.expected)}</span> expected
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </ChartPanel>
  );
}
