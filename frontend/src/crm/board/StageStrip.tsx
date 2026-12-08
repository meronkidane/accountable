import { useEffect, useRef } from "react";

import { STAGES, STAGE_NAMES } from "../deals";
import type { Stage } from "../queries";
import { STAGE_COLORS } from "../charts/stageColors";

type Props = { current: Stage; onChoose: (stage: Stage) => void };

/**
 * The six stage names over the compact board, the one in view a pill in its own color.
 * Tapping a name goes to that stage, and the strip keeps the current one in view.
 */
export function StageStrip({ current, onChoose }: Props) {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>(`[data-stage="${current}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);

  return (
    <nav aria-label="Stages" className="flex-none">
      <div ref={strip} className="flex gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {STAGES.map((stage) => {
          const on = stage === current;
          return (
            <button
              key={stage}
              type="button"
              data-stage={stage}
              aria-current={on ? "true" : undefined}
              onClick={() => onChoose(stage)}
              style={on ? { background: STAGE_COLORS[stage].fill, color: STAGE_COLORS[stage].ink } : undefined}
              className={`flex h-8 flex-none items-center rounded-full px-3 text-[13px] font-semibold touch:h-11 ${
                on ? "" : "text-muted"
              }`}
            >
              {STAGE_NAMES[stage]}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
