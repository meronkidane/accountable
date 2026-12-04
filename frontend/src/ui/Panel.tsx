import type { ReactNode } from 'react';

export function Panel({
  title,
  titleId,
  subtitle,
  actions,
  children,
  className = '',
  headingLevel = 2,
}: {
  title?: ReactNode;
  titleId?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section aria-labelledby={title ? titleId : undefined} className={`min-w-0 rounded-panel bg-surface p-6 ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <Heading id={titleId} className="text-panel font-semibold">
                {title}
              </Heading>
            )}
            {subtitle && <p className="mt-0.5 text-small text-ink-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
