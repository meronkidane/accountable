// Revenue won as a line above deals won as bars, sharing one set of months; this month is "so far" (DASH-2, DASH-3).
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { count, money, monthName, shortMoney } from '../../lib/format';
import { ChartPanel } from '../../ui/ChartPanel';
import { AXIS_TICK, GREEN, GREEN_STRONG, GREEN_TINT, INK, INK_MUTED, LINE, TooltipBox } from './chartBits';
import type { DashboardData } from './api';

type Month = DashboardData['months'][number];
interface Point {
  key: string;
  label: string;
  long: string;
  revenue: number;
  deals: number;
  soFar: boolean;
  /** The solid line: the finished months */
  done: number | null;
  /** The dashed line: from last month into this month so far */
  partial: number | null;
  /** The best finished month, labeled like the mockup */
  bestRevenue: boolean;
  bestDeals: boolean;
}

const Y_WIDTH = 52;
const MARGIN = { top: 22, right: 76, bottom: 0, left: 0 };

function best(months: Month[], key: 'revenue' | 'deals'): string | undefined {
  const finished = months.filter((m) => !m.so_far && m[key] > 0);
  return [...finished].sort((a, b) => b[key] - a[key])[0]?.month;
}

function points(months: Month[]): Point[] {
  const n = months.length;
  const topRevenue = best(months, 'revenue');
  const topDeals = best(months, 'deals');
  return months.map((m, i) => ({
    key: m.month,
    label: monthName(m.month),
    long: `${monthName(m.month, 'long')} ${m.month.slice(0, 4)}`,
    revenue: m.revenue,
    deals: m.deals,
    soFar: m.so_far,
    done: m.so_far ? null : m.revenue,
    partial: months[n - 1]?.so_far && i >= n - 2 ? m.revenue : null,
    bestRevenue: m.month === topRevenue,
    bestDeals: m.month === topDeals,
  }));
}

export function summary(months: Month[]): string {
  if (months.length === 0) return 'Won by month. Nothing won yet.';
  const finished = months.filter((m) => !m.so_far);
  const best = [...(finished.length ? finished : months)].sort((a, b) => b.revenue - a.revenue)[0];
  const now = months[months.length - 1];
  return (
    `Revenue and deals won by month. Highest in ${monthName(best.month, 'long')}, ${money(best.revenue)}. ` +
    `${monthName(now.month, 'long')} so far, ${money(now.revenue)} from ${count(now.deals)} ${now.deals === 1 ? 'deal' : 'deals'}.`
  );
}

function RevenueTip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return <TooltipBox title={`${p.long}${p.soFar ? ', so far' : ''}`}>{money(p.revenue)} won</TooltipBox>;
}

function DealsTip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <TooltipBox title={`${p.long}${p.soFar ? ', so far' : ''}`}>
      {count(p.deals)} {p.deals === 1 ? 'deal' : 'deals'} won
    </TooltipBox>
  );
}

/** The best month's point, with its value above it. */
function BestDot(props: { cx?: number; cy?: number; payload?: Point; index?: number }) {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null || !payload?.bestRevenue) return <g key={`best-${props.index}`} />;
  return (
    <g key={`best-${props.index}`}>
      <circle cx={cx} cy={cy} r={4} fill={GREEN_STRONG} stroke="#fff" strokeWidth={2} />
      <text x={cx} y={cy - 10} textAnchor="middle" fill={INK} fontSize={12} fontFamily={AXIS_TICK.fontFamily}>
        {money(payload.revenue)}
      </text>
    </g>
  );
}

/** This month's point: hollow, with its value and "so far". */
function SoFarDot(props: { cx?: number; cy?: number; payload?: Point; index?: number }) {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null || !payload?.soFar) return <g key={`dot-${props.index}`} />;
  return (
    <g key={`dot-${props.index}`}>
      <circle cx={cx} cy={cy} r={5} fill="#fff" stroke={GREEN_STRONG} strokeWidth={2} />
      <text x={cx + 10} y={cy - 2} fill={INK} fontSize={12} fontFamily={AXIS_TICK.fontFamily}>
        {money(payload.revenue)}
      </text>
      <text x={cx + 10} y={cy + 13} fill={INK_MUTED} fontSize={11}>
        so far
      </text>
    </g>
  );
}

function DealsLabel(props: { x?: number | string; y?: number | string; width?: number | string; value?: unknown; index?: number; last: number; best: number; soFar: boolean }) {
  const x = Number(props.x);
  const y = Number(props.y);
  const width = Number(props.width);
  if (props.index === props.best && props.index !== props.last) {
    return (
      <text x={x + width / 2} y={y - 6} textAnchor="middle" fill={INK} fontSize={12} fontFamily={AXIS_TICK.fontFamily}>
        {String(props.value)}
      </text>
    );
  }
  if (props.index !== props.last) return null;
  return (
    <g>
      <text x={x + width / 2} y={y - 6} textAnchor="middle" fill={INK} fontSize={12} fontFamily={AXIS_TICK.fontFamily}>
        {String(props.value)}
      </text>
      {props.soFar && (
        <text x={x + width + 6} y={y + 12} fill={INK_MUTED} fontSize={11}>
          so far
        </text>
      )}
    </g>
  );
}

export function WonByMonth({ months }: { months: Month[] }) {
  const data = points(months);
  const first = months[0];
  const lastMonth = months[months.length - 1];
  const subtitle = first
    ? `${monthName(first.month, 'long')} ${first.month.slice(0, 4)} to ${monthName(lastMonth.month, 'long')} ${lastMonth.month.slice(0, 4)}, with this month so far`
    : undefined;
  return (
    <ChartPanel
      title="Won by month"
      subtitle={subtitle}
      summary={summary(months)}
      table={{
        columns: [{ label: 'Month' }, { label: 'Revenue won', numeric: true }, { label: 'Deals won', numeric: true }],
        rows: data.map((p) => ({ key: p.key, cells: [`${p.long}${p.soFar ? ' (so far)' : ''}`, money(p.revenue), count(p.deals)] })),
      }}
    >
      <h3 className="text-small font-semibold">Revenue</h3>
      <div className="h-64" role="img" aria-label={`Revenue won by month. ${summary(months)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ ...MARGIN, bottom: 8 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={LINE} strokeDasharray="2 4" />
            <XAxis dataKey="label" hide />
            <YAxis width={Y_WIDTH} domain={[0, 'auto']} tickFormatter={shortMoney} tick={AXIS_TICK} axisLine={false} tickLine={false} tickCount={4} interval={0} />
            <Tooltip content={<RevenueTip />} cursor={{ stroke: LINE }} />
            <Area dataKey="revenue" type="linear" stroke="none" fill={GREEN_TINT} fillOpacity={1} isAnimationActive={false} activeDot={false} />
            <Line dataKey="done" type="linear" stroke={GREEN_STRONG} strokeWidth={2} dot={BestDot} activeDot={{ r: 4, fill: GREEN_STRONG, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} connectNulls={false} />
            <Line dataKey="partial" type="linear" stroke={GREEN_STRONG} strokeWidth={2} strokeDasharray="3 4" dot={SoFarDot} activeDot={false} isAnimationActive={false} tooltipType="none" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <h3 className="mt-3 text-small font-semibold">Deals</h3>
      <div className="h-44" role="img" aria-label="Deals won by month">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={MARGIN} barCategoryGap={6} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={LINE} strokeDasharray="2 4" />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: LINE }} tickLine={false} interval="preserveStartEnd" minTickGap={6} />
            <YAxis width={Y_WIDTH} allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} tickCount={4} />
            <Tooltip content={<DealsTip />} cursor={{ fill: 'rgba(7,59,76,0.05)' }} />
            <Bar dataKey="deals" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {data.map((p) => (
                <Cell key={p.key} fill={p.soFar ? GREEN : GREEN_STRONG} />
              ))}
              <LabelList dataKey="deals" content={(props) => <DealsLabel {...props} last={data.length - 1} best={data.findIndex((p) => p.bestDeals)} soFar={!!data.at(-1)?.soFar} />} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}
