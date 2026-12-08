import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router";
import { Toaster } from "sonner";

import { formatDate } from "../lib/dates";
import { useToday } from "../lib/useToday";
import { AccountMenu } from "./AccountMenu";
import { ConnectionMessage } from "./ConnectionMessage";
import { Icon, type IconName } from "./Icon";

type Section = { to: string; label: string; icon: IconName; short?: string };

/** One list for both bars, so they can't disagree. */
export const SECTIONS: Section[] = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  // The only shortened name in the app, where the full word can't fit a fifth of a small phone.
  { to: "/organizations", label: "Organizations", icon: "organizations", short: "Orgs" },
  { to: "/contacts", label: "Contacts", icon: "contacts" },
  { to: "/deals", label: "Deals", icon: "deals" },
  { to: "/pipeline", label: "Pipeline", icon: "pipeline" },
];

/**
 * The top bar's sections. Wide from 1280px: icons and names. Medium, and wide up to 1280px
 * where every name doesn't fit: icons, with the current section's name beside its icon, and
 * every icon named for screen readers. Compact: the bottom bar instead.
 */
function TopSections() {
  return (
    <nav aria-label="Sections" className="hidden gap-0.5 md:flex">
      {SECTIONS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `flex h-9 items-center justify-center gap-[7px] rounded-control px-2.5 font-medium xl:px-3 touch:h-11 touch:min-w-11 ${
              isActive ? "bg-sea-green font-semibold text-midnight" : "hover:bg-page"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon name={icon} size={17} />
              <span className={isActive ? "" : "max-xl:sr-only"}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

/** The compact layout's sections, in a bar floating at the foot of the screen, within reach of a thumb. */
function BottomBar() {
  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-30 px-[max(8px,env(safe-area-inset-left))] pb-[max(8px,env(safe-area-inset-bottom))] md:hidden"
    >
      {/* Each section is as wide as its name, and they share what's left equally. */}
      <div className="flex h-16 gap-1 rounded-panel bg-panel p-1.5 shadow-popover">
        {SECTIONS.map(({ to, label, icon, short }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            aria-label={label}
            className={({ isActive }) =>
              `flex min-w-11 flex-auto flex-col items-center justify-center gap-0.5 rounded-card px-1 text-[11px] leading-[14px] font-semibold whitespace-nowrap ${
                isActive ? "bg-sea-green text-midnight" : "text-muted"
              }`
            }
          >
            <Icon name={icon} size={20} />
            {short ? (
              <>
                <span aria-hidden="true" className="narrow-phone:hidden">
                  {label}
                </span>
                <span aria-hidden="true" className="hidden narrow-phone:inline">
                  {short}
                </span>
              </>
            ) : (
              <span aria-hidden="true">{label}</span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/** The frame around every page. search fills the top bar's search slot, so this folder needs nothing from crm/. */
export function Shell({ search }: { search?: ReactNode }) {
  const today = useToday();
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col pb-bottom-bar safe-x safe-top">
      <header className="mx-2 mt-2 flex h-14 flex-none items-center gap-2 rounded-panel bg-panel pr-1.5 pl-4 md:mx-5 md:mt-3 md:gap-4 md:pr-2.5 md:pl-5 xl:gap-7">
        <div className="text-[19px] leading-6 font-semibold">Accountable</div>
        <TopSections />
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {search}
          <span className="num hidden text-[13px] whitespace-nowrap text-muted lg:inline">{formatDate(today)}</span>
          <AccountMenu today={formatDate(today)} />
        </div>
      </header>
      <ConnectionMessage />
      <main className="flex min-h-0 flex-1 flex-col">
        <Outlet />
      </main>
      <BottomBar />
      <Toaster
        position="bottom-center"
        offset={{ bottom: "var(--toast-bottom)" }}
        mobileOffset={{ bottom: "var(--toast-bottom)" }}
        toastOptions={{ className: "font-sans" }}
      />
    </div>
  );
}
