import { LogOut } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";

import { signOut, useSignedInPerson } from "../lib/auth";
import { initials } from "../lib/people";
import { applyTheme, currentTheme, THEMES, type Theme } from "../lib/theme";

const THEME_LABELS: Record<Theme, string> = { light: "Light", dark: "Dark", system: "System" };

function isTheme(value: string): value is Theme {
  return (THEMES as readonly string[]).includes(value);
}

/**
 * The initials button at the end of the top bar, and its menu: who is signed in, the theme, and
 * Sign out. In the compact and medium layouts the top bar has no room for today's date, so the
 * menu shows it at its top.
 */
export function AccountMenu({ today }: { today: string }) {
  const person = useSignedInPerson();
  const [theme, setTheme] = useState<Theme>(currentTheme);
  if (!person) return null;

  function choose(value: string) {
    if (!isTheme(value)) return;
    applyTheme(value);
    setTheme(value);
  }

  return (
    <DropdownMenu.Root>
      {/* On a touch screen the tap area is 44px, with the 32px circle drawn inside it. */}
      <DropdownMenu.Trigger
        aria-label="Account menu"
        className="inline-flex size-8 flex-none items-center justify-center rounded-full touch:size-11"
      >
        <span
          aria-hidden="true"
          className="inline-flex size-8 items-center justify-center rounded-full bg-page text-[13px] font-semibold text-ink"
        >
          {initials(person.name)}
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 w-[calc(100vw-32px)] rounded-card bg-panel p-1.5 text-ink shadow-popover md:w-[240px]"
        >
          <p className="num px-2.5 pt-1.5 text-[13px] text-muted lg:hidden" data-testid="menu-date">
            {today}
          </p>
          <div className="px-2.5 pt-1.5 pb-2 text-[13px] text-muted">
            <p className="truncate font-medium">{person.name}</p>
            {person.email !== person.name && <p className="truncate">{person.email}</p>}
          </div>
          <DropdownMenu.Label className="px-2.5 pb-1.5 text-xs font-medium text-muted">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={choose} className="flex gap-1 px-1.5 pb-2">
            {THEMES.map((value) => (
              <DropdownMenu.RadioItem
                key={value}
                value={value}
                // Keep the menu open, so the page can be seen changing under it.
                onSelect={(event) => event.preventDefault()}
                className="flex h-8 flex-1 cursor-pointer items-center justify-center rounded-control text-[13px] font-medium touch:h-11 data-[highlighted]:data-[state=unchecked]:bg-page data-[state=checked]:bg-sea-green data-[state=checked]:font-semibold data-[state=checked]:text-midnight"
              >
                {THEME_LABELS[value]}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item
            onSelect={() => void signOut()}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-2.5 font-medium data-[highlighted]:bg-page touch:h-11"
          >
            <LogOut size={16} aria-hidden="true" className="text-muted" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
