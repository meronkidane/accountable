import { Ellipsis } from "lucide-react";
import { DropdownMenu } from "radix-ui";

export type MoreItem = { label: string; onSelect: () => void; destructive?: boolean };

type Props = {
  /** The button's name for screen readers, such as "More" or "More for Harbor & Pine". */
  label: string;
  items: MoreItem[];
};

/**
 * The ellipsis button and its menu, wherever the compact layout has no room for a row of
 * buttons: the compact lists, a record's title and the timeline's entries. 44px on a touch screen.
 */
export function MoreMenu({ label, items }: Props) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger aria-label={label} className="icon-btn flex-none">
        <Ellipsis size={18} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 min-w-[180px] rounded-card bg-panel p-1.5 text-ink shadow-popover"
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.label}
              onSelect={item.onSelect}
              data-destructive={item.destructive || undefined}
              className="flex h-9 cursor-pointer items-center rounded-md px-2.5 font-medium outline-none data-[highlighted]:bg-page data-[destructive]:text-chip-alert touch:h-11"
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
