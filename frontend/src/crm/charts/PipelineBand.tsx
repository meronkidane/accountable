import { Link } from "react-router";

import { money } from "../../lib/money";
import { plural } from "../../lib/words";
import { STAGE_NAMES } from "../deals";
import type { Dashboard } from "../queries";
import { STAGE_COLORS } from "./stageColors";

/**
 * The open stages as blocks sized by value. From the medium layout each block names its
 * stage, value and count. In the compact layout the blocks make one 24px bar, too thin to
 * write in, so a list under it gives each stage's color as a swatch beside its name, value
 * and count. The whole thing links to the Pipeline. Changed by CSS alone.
 */
export function PipelineBand({ stages }: { stages: Dashboard["band"] }) {
  const anyValue = stages.some((stage) => stage.value > 0);
  return (
    <Link to="/pipeline" aria-label="Open the pipeline" className="block min-w-0" data-testid="pipeline-band">
      <div className="flex h-6 min-w-0 gap-0.5 md:h-[76px]">
        {stages.map((stage) => {
          const { fill, ink } = STAGE_COLORS[stage.stage];
          return (
            <div
              key={stage.stage}
              data-testid={`band-${stage.stage}`}
              style={{ flex: `${anyValue ? stage.value : 1} 1 0`, background: fill, color: ink }}
              className="rounded-sm first:rounded-l-[10px] last:rounded-r-[10px] md:min-w-[104px] md:px-2.5 md:py-2"
            >
              <div className="max-md:hidden">
                <div className="text-[14px] leading-[18px] font-semibold">{STAGE_NAMES[stage.stage]}</div>
                <div className="num text-[15px] leading-5 font-medium">{money(stage.value)}</div>
                <div className="text-[13px] leading-[18px] font-medium">{plural(stage.count, "deal")}</div>
              </div>
            </div>
          );
        })}
      </div>
      <ul className="mt-2.5 flex flex-col gap-1.5 md:hidden" data-testid="band-list">
        {stages.map((stage) => (
          <li key={stage.stage} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-3 flex-none rounded-full"
              style={{ background: STAGE_COLORS[stage.stage].fill }}
            />
            <span className="flex-1 font-medium">{STAGE_NAMES[stage.stage]}</span>
            <span className="num text-[13px]">{money(stage.value)}</span>
            <span className="w-[62px] text-right text-[13px] text-muted">{plural(stage.count, "deal")}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}
