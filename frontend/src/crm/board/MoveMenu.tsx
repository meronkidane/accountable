import { DropdownMenu } from "radix-ui";
import { useState } from "react";

import { STAGES, STAGE_NAMES, moveDown, moveToStage, moveUp, type Move } from "../deals";
import type { Deal, Stage } from "../queries";
import { STAGE_COLORS } from "../charts/stageColors";

/** The card whose menu is open, and the button it opened from, so the menu sits beside it. */
export type MenuFor = { dealId: number; button: HTMLElement };

type Props = {
  columns: Record<Stage, Deal[]>;
  menuFor: MenuFor | null;
  onMove: (move: Move) => void;
  onClose: () => void;
};

const ITEM =
  "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 outline-none data-[highlighted]:bg-page touch:h-11";

/**
 * One menu for the whole board, opened at the card whose button was pressed, so 500 cards
 * each carry a plain button rather than a menu of their own. Every item sends the same move
 * a drop would, so it updates at once and rolls back the same way.
 */
export function MoveMenu({ columns, menuFor, onMove, onClose }: Props) {
  const stage = menuFor ? STAGES.find((item) => columns[item].some((deal) => deal.id === menuFor.dealId)) : undefined;
  const open = menuFor !== null && stage !== undefined;
  const box = menuFor?.button.getBoundingClientRect();
  const up = open ? moveUp(columns, menuFor.dealId) : null;
  const down = open ? moveDown(columns, menuFor.dealId) : null;
  // Kept past closing, which clears menuFor before the menu hands focus back.
  const [lastDeal, setLastDeal] = useState<number | null>(null);
  if (menuFor && menuFor.dealId !== lastDeal) setLastDeal(menuFor.dealId);

  function choose(move: Move | null) {
    if (move) onMove(move);
  }

  return (
    <DropdownMenu.Root open={open} onOpenChange={(next) => !next && onClose()} modal={false}>
      {/* Stands where the card's button is, so the menu opens beside it. */}
      <DropdownMenu.Trigger
        aria-hidden="true"
        tabIndex={-1}
        className="pointer-events-none fixed opacity-0"
        style={box ? { left: box.left, top: box.top, width: box.width, height: box.height } : undefined}
      />
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          // Named here rather than by its trigger, which is an empty stand-in.
          aria-label="Move deal"
          aria-labelledby={undefined}
          // Back to the card's own button, rather than the stand-in the menu opened from. It's found
          // again by the deal, since a card moved to another stage is drawn anew in that column.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document
              .querySelector<HTMLElement>(`[data-deal-id="${lastDeal}"] [data-move-menu]`)
              ?.focus({ preventScroll: true });
          }}
          className="z-50 w-[220px] rounded-card bg-panel p-1.5 text-ink shadow-popover"
        >
          <DropdownMenu.Label className="px-2.5 pt-1 pb-1 text-xs font-medium text-muted">Move to</DropdownMenu.Label>
          {STAGES.filter((item) => item !== stage).map((item) => (
            <DropdownMenu.Item
              key={item}
              className={ITEM}
              onSelect={() => menuFor && choose(moveToStage(columns, menuFor.dealId, item))}
            >
              <span
                aria-hidden="true"
                className="size-3 flex-none rounded-full"
                style={{ background: STAGE_COLORS[item].fill }}
              />
              {STAGE_NAMES[item]}
            </DropdownMenu.Item>
          ))}
          {(up || down) && <DropdownMenu.Separator className="mx-1 my-1 h-px bg-grid" />}
          {up && (
            <DropdownMenu.Item className={ITEM} onSelect={() => choose(up)}>
              Move up
            </DropdownMenu.Item>
          )}
          {down && (
            <DropdownMenu.Item className={ITEM} onSelect={() => choose(down)}>
              Move down
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
