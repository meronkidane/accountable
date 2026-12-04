// The sales funnel: centered bars from New to Won, joined by gray connectors (DASH-5, 3.4).
import { count, money } from '../../lib/format';
import { Dot } from '../../ui/Badge';
import { ChartPanel } from '../../ui/ChartPanel';
import { STAGE } from '../stages';
import type { DashboardData } from './api';

type Step = DashboardData['funnel'][number];
const ROW = 66;
const BAR = 24;
const CONNECTOR = '#e3eaec';

export function funnelSummary(steps: Step[]): string {
  const first = steps[0];
  const won = steps[steps.length - 1];
  if (!first || first.value === 0) return 'Sales funnel. No deals were created in the last 12 months.';
  const share = Math.round((won.value / first.value) * 100);
  return `Sales funnel. Of ${money(first.value)} that entered New, ${money(won.value)} reached Won, ${share}%.`;
}

export function Funnel({ steps }: { steps: Step[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  const width = (v: number) => Math.max(v > 0 ? 2 : 0, (v / max) * 100);
  const height = steps.length * ROW;
  return (
    <ChartPanel
      title="Sales funnel"
      subtitle="Value that reached each stage, for deals created in the last 12 months"
      summary={funnelSummary(steps)}
      table={{
        columns: [{ label: 'Stage' }, { label: 'Value reached', numeric: true }, { label: 'Deals', numeric: true }, { label: 'Carried on', numeric: true }],
        rows: steps.map((s) => ({
          key: s.stage,
          cells: [STAGE[s.stage].name, money(s.value), count(s.count), s.share == null ? '—' : `${s.share}%`],
        })),
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-x-3 sm:grid-cols-[7.5rem_minmax(0,1fr)_11.5rem] sm:gap-x-4">
        <ul className="contents">
          {steps.map((s, i) => (
            <li key={s.stage} className="contents">
              <span className="col-start-1 hidden items-center gap-2 text-list font-medium sm:flex" style={{ gridRow: i + 1, height: ROW }}>
                <Dot color={STAGE[s.stage].mark} />
                {STAGE[s.stage].name}
              </span>
              <span className="col-start-2 flex flex-col justify-center text-small sm:col-start-3" style={{ gridRow: i + 1, height: ROW }}>
                <span className="flex items-center gap-1.5 font-medium sm:hidden">
                  <Dot color={STAGE[s.stage].mark} size={7} />
                  {STAGE[s.stage].name}
                </span>
                <span className="num font-medium">{money(s.value)}</span>
                <span className="text-ink-muted">
                  {count(s.count)} {s.count === 1 ? 'deal' : 'deals'}
                  {s.share != null && `, ${s.share}% carried on`}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <svg
          aria-hidden
          className="col-start-1 row-start-1 w-full sm:col-start-2"
          style={{ gridRow: `1 / span ${steps.length}`, height }}
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
        >
          {steps.map((s, i) => {
            const next = steps[i + 1];
            const y = i * ROW + (ROW - BAR) / 2;
            const w = width(s.value);
            const nodes = [];
            if (next) {
              const nw = width(next.value);
              const y2 = y + ROW;
              nodes.push(
                <polygon
                  key={`c-${s.stage}`}
                  fill={CONNECTOR}
                  points={`${50 - w / 2},${y + BAR} ${50 + w / 2},${y + BAR} ${50 + nw / 2},${y2} ${50 - nw / 2},${y2}`}
                />,
              );
            }
            nodes.push(<rect key={s.stage} x={50 - w / 2} y={y} width={w} height={BAR} rx={1.2} fill={STAGE[s.stage].fill} />);
            return nodes;
          })}
        </svg>
      </div>
    </ChartPanel>
  );
}
