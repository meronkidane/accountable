import type { ReactNode } from 'react';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="font-serif text-accent text-ink">{title}</p>
      {children && <div className="flex flex-col items-center gap-3 text-body text-ink-muted">{children}</div>}
    </div>
  );
}
