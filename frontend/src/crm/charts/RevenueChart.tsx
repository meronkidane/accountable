import { Area, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from "recharts";

import { money, shortMoney } from "../../lib/money";
import type { Dashboard } from "../queries";
import { ChartTooltip } from "./ChartTooltip";
import { useLayout, useTouch } from "../../lib/layout";
import { REVENUE_MARGIN, labelledMonths, revenueEdges, revenueY, useSize, useTapTooltip } from "./geometry";
import { MonthsTable } from "./MonthsTable";

const AXIS_TEXT = { fontSize: 12, fontFamily: "var(--font-mono)", fontWeight: 500 };
const MONEY_TEXT = { ...AXIS_TEXT, fill: "var(--color-ink)" };
// Text on the Sea Green fill, such as the month labels, is Midnight in both modes.
const ON_FILL_TEXT = { ...AXIS_TEXT, fill: "var(--color-midnight)" };

function niceTop(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10;
  return step * power;
}

type Row = {
  x: number;
  fill: number;
  solid?: number;
  dashed?: number;
  label?: string;
  revenue?: number;
  current?: boolean;
};

type TipProps = { active?: boolean; payload?: { payload: Row }[] };

function Tip({ active, payload }: TipProps) {
  const row = payload?.[0]?.payload;
  if (!active || row?.revenue === undefined) return null;
  return <ChartTooltip value={money(row.revenue)} label={row.current ? `${row.label} so far` : row.label} />;
}

type TickProps = { x?: number; y?: number; payload?: { value: number }; fillTop: number };

/** A money label sits just above its grid line, and on the fill when the fill is higher. */
function MoneyTick({ x = 0, y = 0, payload, fillTop }: TickProps) {
  const baseline = y - 5;
  const onFill = baseline - 6 > fillTop;
  return (
    <text x={x + 6} y={baseline} textAnchor="end" style={onFill ? ON_FILL_TEXT : MONEY_TEXT}>
      {shortMoney(payload?.value ?? 0)}
    </text>
  );
}

type DotProps = { cx?: number; cy?: number; payload?: Row };

function EndDot({ cx, cy, payload }: DotProps) {
  if (!payload?.current || cx === undefined || cy === undefined) return null;
  return <circle cx={cx} cy={cy} r={5} fill="var(--color-won-fill)" stroke="var(--color-panel)" strokeWidth={2} />;
}

export function RevenueChart({ months }: { months: Dashboard["months"] }) {
  const { ref, size } = useSize();
  const layout = useLayout();
  const touch = useTouch();
  const tip = useTapTooltip(touch, ref);
  const top = niceTop(Math.max(...months.map((month) => month.revenue)));
  const last = months.length - 1;
  const shown =
    size.width > REVENUE_MARGIN.left + REVENUE_MARGIN.right && size.height > REVENUE_MARGIN.top + REVENUE_MARGIN.bottom;
  const edges = revenueEdges(size.width, size.height, months.length, top);
  // The fill is level from the current month to the panel's right edge, where the money labels are.
  const fillTop = revenueY(months[last].revenue, size.height, top, edges.bottom);

  const rows: Row[] = [
    { x: edges.left, fill: months[0].revenue },
    ...months.map((month, index) => ({
      x: index,
      fill: month.revenue,
      // The current month isn't finished, so its segment is dashed and can't read as a fall.
      solid: index < last ? month.revenue : undefined,
      dashed: index >= last - 1 ? month.revenue : undefined,
      label: month.label,
      revenue: month.revenue,
      current: index === last,
    })),
    { x: edges.right, fill: months[last].revenue },
  ];

  return (
    <>
      <div
        ref={ref}
        role="img"
        aria-label={`Revenue won per month for the last 12 months, ending at ${money(months[last].revenue)} so far this month`}
        className="absolute inset-0"
      >
        {shown && (
          <ComposedChart
            width={size.width}
            height={size.height}
            data={rows}
            margin={{ top: REVENUE_MARGIN.top, right: 0, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              x={REVENUE_MARGIN.left}
              width={size.width - REVENUE_MARGIN.left}
              vertical={false}
              stroke="var(--color-grid)"
              horizontalValues={[0.25, 0.5, 0.75, 1].map((share) => top * share)}
            />
            <XAxis
              type="number"
              dataKey="x"
              domain={[edges.left, edges.right]}
              ticks={labelledMonths(months.length, layout, 1)}
              tickFormatter={(index: number) => months[index]?.label ?? ""}
              mirror
              axisLine={false}
              tickLine={false}
              tick={ON_FILL_TEXT}
              interval={0}
            />
            <YAxis
              orientation="right"
              domain={[edges.bottom, top]}
              ticks={[0.25, 0.5, 0.75, 1].map((share) => top * share)}
              mirror
              axisLine={false}
              tickLine={false}
              tick={<MoneyTick fillTop={fillTop} />}
              tickMargin={12}
              allowDataOverflow
            />
            <Tooltip {...tip} content={<Tip />} cursor={{ stroke: "var(--color-won-fill)", strokeWidth: 1 }} />
            <Area
              type="linear"
              dataKey="fill"
              fill="var(--color-sea-green)"
              fillOpacity={1}
              stroke="none"
              baseValue={edges.bottom}
              activeDot={false}
            />
            <Line
              type="linear"
              dataKey="solid"
              stroke="var(--color-won-fill)"
              strokeWidth={2}
              dot={false}
              activeDot={false}
              connectNulls={false}
            />
            <Line
              type="linear"
              dataKey="dashed"
              stroke="var(--color-won-fill)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={<EndDot />}
              activeDot={false}
              connectNulls={false}
            />
          </ComposedChart>
        )}
      </div>
      <MonthsTable months={months} caption="Revenue and deals won per month" />
    </>
  );
}
