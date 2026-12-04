// Menus on React Aria Components, with submenus.
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps,
  MenuTrigger,
  Popover,
  Separator,
  SubmenuTrigger,
} from 'react-aria-components';

const popover =
  'min-w-48 rounded-control bg-surface p-1.5 shadow-lifted outline-none transition-opacity duration-150 data-[entering]:opacity-0 data-[exiting]:opacity-0';
const item =
  'flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-list text-ink outline-none data-[focused]:bg-page data-[disabled]:cursor-default data-[disabled]:text-ink-muted';

export function Menu({
  trigger,
  children,
  label,
  placement = 'bottom end',
}: {
  trigger: ReactNode;
  children: ReactNode;
  label: string;
  placement?: 'bottom end' | 'bottom start';
}) {
  return (
    <MenuTrigger>
      {trigger}
      <Popover placement={placement} className={popover}>
        <AriaMenu aria-label={label} className="outline-none">
          {children}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}

export function MenuItem({ children, destructive, ...props }: MenuItemProps & { destructive?: boolean; children: ReactNode }) {
  return (
    <AriaMenuItem {...props} className={`${item} ${destructive ? 'text-raspberry-text' : ''}`}>
      {children}
    </AriaMenuItem>
  );
}

export function SubMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <SubmenuTrigger>
      <AriaMenuItem className={item} textValue={label}>
        <span className="flex-1">{label}</span>
        <ChevronRight aria-hidden size={16} strokeWidth={1.75} />
      </AriaMenuItem>
      <Popover className={popover} offset={-4} crossOffset={-6}>
        <AriaMenu aria-label={label} className="outline-none">
          {children}
        </AriaMenu>
      </Popover>
    </SubmenuTrigger>
  );
}

export function MenuSeparator() {
  return <Separator className="mx-2 my-1 h-px bg-line" />;
}
