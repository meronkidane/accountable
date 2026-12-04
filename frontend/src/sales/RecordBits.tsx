// Pieces the record pages share: the details list, actions, and the loading and missing states.
import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { NotFound } from '../app/NotFound';
import { PageHeader } from '../app/PageHeader';
import { ApiError, errorMessage } from '../lib/api/client';
import { Button } from '../ui/Button';
import { Loading, Skeleton } from '../ui/Skeleton';

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([term, value]) => (
        <div key={term} className="min-w-0">
          <dt className="text-small font-medium text-ink-muted">{term}</dt>
          <dd className="mt-0.5 break-words">{value || <span className="text-ink-muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RecordActions({ noun, onEdit, onDelete }: { noun: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <Button variant="secondary" onPress={onEdit}>
        <Pencil aria-hidden size={16} strokeWidth={1.75} />
        Edit {noun}
      </Button>
      <Button variant="secondary" onPress={onDelete}>
        <Trash2 aria-hidden size={16} strokeWidth={1.75} />
        Delete {noun}
      </Button>
    </>
  );
}

export function RecordState({ error, back, noun }: { error: unknown; back: { to: string; label: string }; noun: string }) {
  if (error instanceof ApiError && error.status === 404) return <NotFound what={`${noun} not found`} />;
  if (error) {
    return (
      <>
        <PageHeader title={`${noun} couldn't load`} back={back} />
        <p role="alert">{errorMessage(error)}</p>
      </>
    );
  }
  return (
    <>
      <PageHeader title={<Skeleton className="h-9 w-72" />} back={back} loading />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="rounded-panel bg-surface p-6">
          <Loading lines={6} />
        </div>
        <div className="rounded-panel bg-surface p-6">
          <Loading lines={8} />
        </div>
      </div>
    </>
  );
}
