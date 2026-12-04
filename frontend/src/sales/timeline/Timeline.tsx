// A contact's or deal's timeline: the activity form on top, then entries newest first (ACT-1 to ACT-4).
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, FileText, Mail, MoreHorizontal, Phone } from 'lucide-react';
import { useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Link } from 'react-router';
import { announce } from '../../app/a11y';
import { errorMessage } from '../../lib/api/client';
import { dateTime, shortDate } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { Button } from '../../ui/Button';
import { Dialog, DialogActions } from '../../ui/Dialog';
import { Checkbox } from '../../ui/fields';
import { Menu, MenuItem } from '../../ui/Menu';
import { Panel } from '../../ui/Panel';
import { Loading } from '../../ui/Skeleton';
import { OverdueBadge, StageName } from '../badges';
import { confirmSaved } from '../forms';
import { refreshAfterChange } from '../queryKeys';
import { ActivityForm } from './ActivityForm';
import { deleteActivity, updateActivity, useTimeline, type TimelineEntry as Entry } from './api';

const ICONS = { note: FileText, call: Phone, email: Mail, stage_change: ArrowRight } as const;
const TYPE_NAMES = { note: 'Note', call: 'Call', email: 'Email' } as const;

export function TimelineEntry({
  entry,
  showDeal,
  today,
  onEdit,
  onDelete,
  onDone,
}: {
  entry: Entry;
  showDeal: boolean;
  today: string;
  onEdit: () => void;
  onDelete: () => void;
  onDone: (done: boolean) => void;
}) {
  const kind = entry.kind === 'stage_change' ? 'stage_change' : (entry.type ?? 'note');
  const Icon = ICONS[kind];
  const isActivity = entry.kind === 'activity';
  const overdue = isActivity && entry.follow_up_date && !entry.done && entry.follow_up_date < today;
  return (
    <li className="grid grid-cols-[2.125rem_minmax(0,1fr)_auto] gap-3.5 py-3 [&+&]:border-t [&+&]:border-line">
      <span className="grid size-[2.125rem] place-items-center rounded-card bg-page" aria-hidden>
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-list break-words whitespace-pre-line">
          {isActivity ? (
            <>
              <span className="sr-only">{TYPE_NAMES[entry.type ?? 'note']}: </span>
              {entry.description}
            </>
          ) : (
            <>
              Moved from <StageName stage={entry.from_stage!} /> to <StageName stage={entry.to_stage!} />
            </>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-muted">
          {showDeal && entry.deal && (
            <Link to={`/deals/${entry.deal.id}`} className="font-medium text-ink hover:underline">
              {entry.deal.name}
            </Link>
          )}
          <span>{isActivity ? `${TYPE_NAMES[entry.type ?? 'note']} · ` : ''}{dateTime(entry.at)}</span>
        </p>
        {isActivity && entry.follow_up_date && (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className={`text-small font-medium ${entry.done ? 'text-ink-muted line-through' : ''}`}>
              Follow up by {shortDate(entry.follow_up_date)}
            </span>
            {overdue && <OverdueBadge />}
            <Checkbox isSelected={!!entry.done} onChange={onDone} aria-label={`Done: ${entry.description}`}>
              <span className="text-small">Done</span>
            </Checkbox>
          </div>
        )}
      </div>
      {isActivity ? (
        <Menu
          label="Activity actions"
          trigger={
            <AriaButton
              aria-label={`Actions for ${TYPE_NAMES[entry.type ?? 'note'].toLowerCase()}: ${entry.description?.slice(0, 40)}`}
              className="grid size-8 place-items-center rounded-lg text-ink-muted outline-none hover:bg-page hover:text-ink data-[focus-visible]:outline-2 data-[focus-visible]:outline-solid data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-focus"
            >
              <MoreHorizontal aria-hidden size={18} strokeWidth={1.75} />
            </AriaButton>
          }
        >
          <MenuItem onAction={onEdit}>Edit</MenuItem>
          <MenuItem onAction={onDelete} destructive>
            Delete
          </MenuItem>
        </Menu>
      ) : (
        <span />
      )}
    </li>
  );
}

export function uniqueEntries<T extends { kind: string; id: number }>(entries: T[]): T[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    const key = `${e.kind}-${e.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function Timeline({ kind, id, title = 'Timeline' }: { kind: 'deal' | 'contact'; id: number; title?: string }) {
  const timeline = useTimeline(kind, id);
  const queryClient = useQueryClient();
  const today = useToday();
  const [editing, setEditing] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Pages come by offset, so an entry logged while the timeline is open can appear on two pages. Show it once.
  const entries = uniqueEntries(timeline.data?.pages.flatMap((p) => p.items) ?? []);
  const refresh = () => refreshAfterChange(queryClient);

  const markDone = async (entry: Entry, done: boolean) => {
    setError(null);
    try {
      await updateActivity(entry.id, { done });
      announce(done ? 'Marked done.' : 'Marked not done.');
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Panel title={title} titleId={`timeline-${kind}-${id}`}>
      <div className="mb-5 rounded-panel bg-page p-4">
        <ActivityForm
          on={kind === 'deal' ? { deal_id: id } : { contact_id: id }}
          onSaved={(a) => {
            confirmSaved(`${a.type === 'note' ? 'Note' : a.type === 'call' ? 'Call' : 'Email'} logged.`);
            void refresh();
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mb-3 font-medium text-raspberry-text">
          {error}
        </p>
      )}
      {timeline.isLoading && <Loading label="Loading the timeline" />}
      {timeline.isSuccess && entries.length === 0 && <p className="text-ink-muted">Nothing logged yet.</p>}
      <ol aria-label={`${title}, newest first`}>
        {entries.map((entry) => (
          <TimelineEntry
            key={`${entry.kind}-${entry.id}`}
            entry={entry}
            today={today}
            showDeal={kind === 'contact'}
            onEdit={() => setEditing(entry)}
            onDelete={() => setDeleting(entry)}
            onDone={(done) => void markDone(entry, done)}
          />
        ))}
      </ol>
      {timeline.hasNextPage && (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onPress={() => timeline.fetchNextPage()}
          isDisabled={timeline.isFetchingNextPage}
        >
          Show older entries
        </Button>
      )}
      <Dialog isOpen={!!editing} onClose={() => setEditing(null)} title="Edit activity" width="lg">
        {editing && (
          <ActivityForm
            entry={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              confirmSaved('Activity saved.');
              void refresh();
            }}
          />
        )}
      </Dialog>
      <Dialog isOpen={!!deleting} onClose={() => setDeleting(null)} title="Delete this activity?" role="alertdialog" width="sm">
        <p className="line-clamp-3 text-ink-muted">{deleting?.description}</p>
        <p className="mt-2">This can't be undone.</p>
        <DialogActions>
          <Button variant="secondary" onPress={() => setDeleting(null)} autoFocus>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onPress={async () => {
              if (!deleting) return;
              try {
                await deleteActivity(deleting.id);
                setDeleting(null);
                confirmSaved('Activity deleted.');
                void refresh();
              } catch (e) {
                setError(errorMessage(e));
                setDeleting(null);
              }
            }}
          >
            Delete activity
          </Button>
        </DialogActions>
      </Dialog>
    </Panel>
  );
}
