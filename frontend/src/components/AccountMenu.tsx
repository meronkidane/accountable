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

/** The initials button at the end of the top bar, and its menu: who is signed in, the theme, and Sign out. */
export function AccountMenu() {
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
      <DropdownMenu.Trigger
        aria-label="Account menu"
        className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-page text-[13px] font-semibold text-ink"
      >
        <span aria-hidden="true">{initials(person.name)}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[240px] rounded-card bg-panel p-1.5 text-ink shadow-popover"
        >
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
                className="flex h-8 flex-1 cursor-pointer items-center justify-center rounded-control text-[13px] font-medium data-[highlighted]:data-[state=unchecked]:bg-page data-[state=checked]:bg-sea-green data-[state=checked]:font-semibold data-[state=checked]:text-midnight"
              >
                {THEME_LABELS[value]}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item
            onSelect={() => void signOut()}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-2.5 font-medium data-[highlighted]:bg-page"
          >
            <LogOut size={16} aria-hidden="true" className="text-muted" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
