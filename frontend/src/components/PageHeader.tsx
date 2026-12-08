import type { ReactNode } from "react";

type Props = {
  title: string;
  baseline?: boolean;
  /** The Add button or a More menu, which stays on the title's line in the compact layout. */
  actions?: ReactNode;
  /** What follows the title. In the compact layout it wraps under it if it doesn't fit. */
  children?: ReactNode;
};

export function PageHeader({ title, baseline, actions, children }: Props) {
  return (
    <div
      className={`flex flex-none flex-wrap gap-x-[18px] gap-y-1 px-4 pt-3 pb-2.5 md:flex-nowrap md:px-6 ${baseline ? "items-baseline" : "items-center"}`}
    >
      <title>{`${title} | Accountable`}</title>
      {/* A line of its own in the compact layout, so a long title shortens rather than pushing the actions off. */}
      <div className="flex min-w-0 items-center gap-3 max-md:w-full md:contents">
        <h1 className="min-w-0 truncate">{title}</h1>
        {actions && <div className="ml-auto flex flex-none items-center gap-2 md:contents">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
