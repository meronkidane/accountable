// The 10 newest timeline entries, activities and stage changes, newest first down each column (DASH-7).
import { ArrowRight, FileText, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router';
import { relative } from '../../lib/format';
import { EmptyState } from '../../ui/EmptyState';
import { Panel } from '../../ui/Panel';
import { StageName } from '../badges';
import type { DashboardData } from './api';

type Entry = DashboardData['recent'][number];
const ICONS = { note: FileText, call: Phone, email: Mail, stage_change: ArrowRight } as const;
const TYPE_NAMES = { note: 'Note', call: 'Call', email: 'Email' } as const;

function Item({ entry }: { entry: Entry }) {
  const kind = entry.kind === 'stage_change' ? 'stage_change' : (entry.type ?? 'note');
  const Icon = ICONS[kind];
  return (
    <li className="grid break-inside-avoid grid-cols-[2.125rem_minmax(0,1fr)] gap-3.5 border-b border-line py-3 last:border-b-0 wide:[&:nth-child(5)]:border-b-0">
      <span className="grid size-[2.125rem] place-items-center rounded-card bg-page" aria-hidden>
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-list break-words">
          {entry.kind === 'activity' ? (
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
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-small text-ink-muted">
          <Link to={`/${entry.on_kind}s/${entry.on.id}`} className="font-medium text-ink hover:underline">
            {entry.on.name}
          </Link>
          <time dateTime={entry.at}>{relative(entry.at)}</time>
        </p>
      </div>
    </li>
  );
}

export function RecentActivity({ entries }: { entries: Entry[] }) {
  return (
    <Panel title="Recent activity" titleId="recent-activity-title">
      {entries.length === 0 ? (
        <EmptyState title="Nothing yet">
          <p>Notes, calls, emails and stage changes will show here.</p>
        </EmptyState>
      ) : (
        <ol className="gap-x-12 wide:columns-2">
          {entries.map((e) => (
            <Item key={`${e.kind}-${e.id}`} entry={e} />
          ))}
        </ol>
      )}
    </Panel>
  );
}
