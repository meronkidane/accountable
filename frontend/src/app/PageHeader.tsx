import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { usePageTitle } from './a11y';

export function PageHeader({
  title,
  tabTitle,
  back,
  badges,
  accent,
  actions,
  loading,
}: {
  title: ReactNode;
  /** The words in the browser tab, when the title isn't plain text */
  tabTitle?: string;
  back?: { to: string; label: string };
  badges?: ReactNode;
  accent?: ReactNode;
  actions?: ReactNode;
  loading?: boolean;
}) {
  usePageTitle(loading ? undefined : (tabTitle ?? (typeof title === 'string' ? title : undefined)));
  return (
    <div className="mt-0.5 mb-5">
      {back && (
        <Link
          to={back.to}
          className="mb-2 inline-flex min-h-6 items-center gap-1.5 text-list font-medium text-ink-muted hover:text-ink hover:underline"
        >
          <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1
            tabIndex={-1}
            data-loading={loading ? 'true' : undefined}
            className="text-title font-semibold tracking-[-0.01em] outline-none focus-visible:outline-2 focus-visible:outline-solid break-words"
          >
            {title}
          </h1>
          {accent && <p className="font-serif text-accent text-ink-muted">{accent}</p>}
          {badges && <div className="flex flex-wrap items-center gap-2 self-center">{badges}</div>}
        </div>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </div>
  );
}
