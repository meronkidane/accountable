import { Funnel, FunnelChart, Tooltip } from "recharts";

import { money } from "../../lib/money";
import { STAGE_NAMES } from "../deals";
import type { Dashboard, Stage } from "../queries";
import { ChartTooltip } from "./ChartTooltip";
import { useLayout, useTouch } from "../../lib/layout";
import {
  FUNNEL_ROUND as ROUND,
  FUNNEL_SIDE,
  FUNNEL_SIDE_NARROW,
  funnelWidths,
  nameFits,
  useSize,
  useTapTooltip,
} from "./geometry";
import { STAGE_COLORS } from "./stageColors";

const GAP = 2;
const PILL = { width: 52, height: 22 };

type FunnelStage = Dashboard["funnel"][number];
type Row = FunnelStage & { name: string };

type SegmentProps = {
  index: number;
  stages: FunnelStage[];
  width: number;
  height: number;
  /** The room to the right for the values and percentages. */
  side: number;
};

/** Each stage's top edge is as wide as the value that reached it. */
function Segment({ index, stages, width, height, side }: SegmentProps) {
  const funnelWidth = width - side;
  const middle = funnelWidth / 2;
  const count = stages.length;
  const pad = ROUND / 2;
  const row = (height - ROUND + GAP) / count;
  const body = row - ROUND - GAP;
  const widths = funnelWidths(
    stages.map((stage) => stage.value),
    width,
    side,
  );

  const stage = stages[index];
  const top = pad + index * row;
  const bottom = top + body;
  const upper = widths[index] / 2;
  const lower = upper + (widths[index + 1] / 2 - upper) * (body / row);
  const centerY = (top + bottom) / 2;
  const edge = middle + (upper + lower) / 2 + pad;
  const join = top - (ROUND + GAP) / 2;
  const { fill, ink } = STAGE_COLORS[stage.stage];
  const name = STAGE_NAMES[stage.stage];
  // A name too long for its segment goes above its value instead, in ink, as on a narrow phone.
  const inside = nameFits(name, upper + lower);

  return (
    <g>
      <path
        d={`M${middle - upper} ${top} L${middle + upper} ${top} L${middle + lower} ${bottom} L${middle - lower} ${bottom} Z`}
        fill={fill}
        stroke={fill}
        strokeWidth={ROUND}
        strokeLinejoin="round"
      />
      {inside ? (
        <text x={middle} y={centerY + 5} textAnchor="middle" style={{ fill: ink, font: "600 14px var(--font-sans)" }}>
          {name}
        </text>
      ) : (
        <text
          x={funnelWidth + 16}
          y={centerY - 6}
          style={{ fill: "var(--color-ink)", font: "600 12px var(--font-sans)" }}
        >
          {name}
        </text>
      )}
      <line
        x1={edge + 4}
        x2={funnelWidth + 10}
        y1={centerY}
        y2={centerY}
        stroke="var(--color-quiet-line)"
        strokeDasharray="2 4"
      />
      <text
        x={funnelWidth + 16}
        y={inside ? centerY + 5 : centerY + 12}
        style={{ fill: "var(--color-ink)", font: "500 14px var(--font-mono)" }}
      >
        {money(stage.value)}
      </text>
      {stage.carried !== null && (
        <>
          <rect
            x={width - PILL.width}
            y={join - PILL.height / 2}
            width={PILL.width}
            height={PILL.height}
            rx={PILL.height / 2}
            fill="var(--color-pill)"
          />
          <text
            x={width - PILL.width / 2}
            y={join + 4}
            textAnchor="middle"
            style={{ fill: "var(--color-ink)", font: "500 12px var(--font-mono)" }}
          >
            {stage.carried}%
          </text>
        </>
      )}
    </g>
  );
}

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return <ChartTooltip value={money(row.value)} label={`reached ${STAGE_NAMES[row.stage as Stage]}`} />;
}

export function SalesFunnel({ stages }: { stages: Dashboard["funnel"] }) {
  const { ref, size } = useSize();
  const touch = useTouch();
  const tip = useTapTooltip(touch, ref);
  const side = useLayout() === "wide" ? FUNNEL_SIDE : FUNNEL_SIDE_NARROW;
  const rows: Row[] = stages.map((stage) => ({ ...stage, name: STAGE_NAMES[stage.stage] }));
  const shown = size.width > side && size.height > 0;
  const summary = stages.map((stage) => `${STAGE_NAMES[stage.stage]} ${money(stage.value)}`).join(", ");

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Sales funnel, value reaching each stage: ${summary}`}
      className="mt-2 min-h-0 flex-1"
    >
      {shown && (
        <FunnelChart width={size.width} height={size.height} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Tooltip {...tip} content={<Tip />} />
          <Funnel
            data={rows}
            dataKey="value"
            nameKey="name"
            isAnimationActive={false}
            shape={({ payload }: { payload?: Row }) => (
              <Segment
                index={stages.findIndex((stage) => stage.stage === payload?.stage)}
                stages={stages}
                width={size.width}
                height={size.height}
                side={side}
              />
            )}
          />
        </FunnelChart>
      )}
    </div>
  );
}
