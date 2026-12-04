// Every open follow-up: overdue first, then due today, then upcoming, 20 at a time (DASH-6, ACT-4).
import { useQueryClient } from '@tanstack/react-query';
import { Clock, FileText, Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { announce } from '../../app/a11y';
import { errorMessage } from '../../lib/api/client';
import { count, shortDate } from '../../lib/format';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Checkbox } from '../../ui/fields';
import { Panel } from '../../ui/Panel';
import { Loading } from '../../ui/Skeleton';
import { DueTodayBadge, OverdueBadge } from '../badges';
import { refreshAfterChange } from '../queryKeys';
import { updateActivity } from '../timeline/api';
import { useFollowUps, type FollowUp } from './api';

const ICONS = { note: FileText, call: Phone, email: Mail } as const;
const TYPE_NAMES = { note: 'Note', call: 'Call', email: 'Email' } as const;
const GROUPS = [
  { bucket: 'overdue', title: 'Overdue' },
  { bucket: 'today', title: 'Due today' },
  { bucket: 'upcoming', title: 'Upcoming' },
] as const;

function Row({ item, onDone }: { item: FollowUp; onDone: () => void }) {
  const Icon = ICONS[item.type];
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] gap-x-3 py-3 [&+&]:border-t [&+&]:border-line">
      <Checkbox isSelected={false} onChange={onDone} aria-label={`Mark done: ${item.description}`} className="self-start pt-px" />
      <div className="min-w-0">
        <p className="text-list break-words">{item.description}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-small text-ink-muted">
          <Icon aria-hidden size={13} strokeWidth={1.75} />
          <span className="sr-only">{TYPE_NAMES[item.type]} on </span>
          <Link to={`/${item.on_kind}s/${item.on.id}`} className="font-medium text-ink hover:underline">
            {item.on.name}
          </Link>
          {item.on_kind === 'contact' && <span>{item.organization.name}</span>}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 text-right">
        {item.bucket === 'overdue' && <OverdueBadge />}
        {item.bucket === 'today' && <DueTodayBadge />}
        {item.bucket !== 'today' && (
          <span className="num text-small text-ink-muted">
            <span className="sr-only">Due </span>
            {shortDate(item.follow_up_date)}
          </span>
        )}
      </div>
    </li>
  );
}

export function FollowUps() {
  const queryClient = useQueryClient();
  const query = useFollowUps();
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const pages = query.data?.pages ?? [];
  const counts = pages.at(-1)?.counts;
  const items = pages.flatMap((p) => p.items).filter((i) => !hidden.has(i.id));

  const markDone = async (item: FollowUp) => {
    setHidden((h) => new Set(h).add(item.id));
    try {
      await updateActivity(item.id, { done: true });
      announce(`Marked done: ${item.description}`);
      await refreshAfterChange(queryClient);
    } catch (e) {
      setHidden((h) => {
        const next = new Set(h);
        next.delete(item.id);
        return next;
      });
      toast.error(`That follow-up couldn't be marked done. ${errorMessage(e)}`);
    }
  };

  const overdue = counts ? Math.max(0, counts.overdue - items.filter((i) => i.bucket === 'overdue' && hidden.has(i.id)).length) : 0;
  return (
    <Panel
      title="Follow-ups"
      titleId="follow-ups-title"
      actions={
        overdue > 0 ? (
          <Badge alert>
            <Clock aria-hidden size={13} strokeWidth={2} />
            {count(overdue)} overdue
          </Badge>
        ) : undefined
      }
    >
      {query.isPending ? (
        <Loading label="Loading follow-ups" lines={8} />
      ) : query.isError ? (
        <p role="alert" className="text-list">
          The follow-ups couldn't be loaded. {errorMessage(query.error)}
        </p>
      ) : items.length === 0 ? (
        <EmptyState title="No follow-ups">
          <p>Add a follow-up date when you log a note, call or email, and it will show here.</p>
        </EmptyState>
      ) : (
        <>
          {GROUPS.map(({ bucket, title }) => {
            const group = items.filter((i) => i.bucket === bucket);
            if (group.length === 0) return null;
            const total = counts?.[bucket] ?? group.length;
            return (
              <section key={bucket} aria-labelledby={`follow-ups-${bucket}`} className="mb-3 last:mb-0">
                <h3 id={`follow-ups-${bucket}`} className="flex items-center gap-2 text-list font-semibold">
                  {title}
                  <span className="num text-small font-normal text-ink-muted">
                    <span className="sr-only">, </span>
                    {count(total)}
                  </span>
                </h3>
                <ul>
                  {group.map((item) => (
                    <Row key={item.id} item={item} onDone={() => void markDone(item)} />
                  ))}
                </ul>
              </section>
            );
          })}
          {query.hasNextPage && (
            <Button
              variant="soft"
              className="mt-4 w-full"
              isPending={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            >
              Show more
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
