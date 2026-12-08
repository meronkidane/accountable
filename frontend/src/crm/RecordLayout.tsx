import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { MoreMenu } from "../components/MoreMenu";
import { PageHeader } from "../components/PageHeader";
import { formatDate } from "../lib/dates";
import type { Recorded } from "./queries";

type HeaderProps = { title: string; chips?: ReactNode; onEdit: () => void; onDelete: () => void };

/** The record's title with its chips, and Edit and Delete: as buttons, or in a More menu beside the title in the compact layout (R7). */
export function RecordHeader({ title, chips, onEdit, onDelete }: HeaderProps) {
  return (
    <PageHeader
      title={title}
      actions={
        <div className="md:hidden">
          <MoreMenu
            label={`More for ${title}`}
            items={[
              { label: "Edit", onSelect: onEdit },
              { label: "Delete", onSelect: onDelete, destructive: true },
            ]}
          />
        </div>
      }
    >
      {chips}
      <div className="ml-auto flex flex-none gap-2 max-md:hidden">
        <button type="button" className="btn btn-secondary bg-panel" onClick={onEdit}>
          <Pencil size={15} aria-hidden="true" />
          Edit
        </button>
        <button type="button" className="btn btn-secondary bg-panel" onClick={onDelete}>
          <Trash2 size={15} aria-hidden="true" />
          Delete
        </button>
      </div>
    </PageHeader>
  );
}

/**
 * Wide: the details and linked records in a narrow column, the timeline beside them. Medium:
 * the details beside the linked records, the timeline across the width under them. Compact:
 * one column, in that order (R7).
 */
export function RecordColumns({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 px-4 pb-4 md:px-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3 md:grid md:grid-cols-2 md:items-start md:[&>:first-child]:row-span-4 lg:flex lg:items-stretch">
        {side}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function SidePanel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="panel px-4 py-4 md:px-[18px]">
      <div className="flex items-center justify-between gap-3">
        <h2>{title}</h2>
        {action}
      </div>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="flex-none text-[13px] leading-[18px] font-semibold">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

export function LinkedList({
  items,
  empty,
}: {
  items: { key: number; to: string; name: string; hint?: ReactNode; end?: ReactNode }[];
  empty: string;
}) {
  if (items.length === 0) return <p className="py-1 text-muted">{empty}</p>;
  return (
    <ul>
      {items.map((item) => (
        <li key={item.key} className="flex items-center justify-between gap-3 py-1.5">
          <div className="min-w-0">
            <Link to={item.to} className="link block truncate font-medium tap-line">
              {item.name}
            </Link>
            {item.hint && <div className="truncate text-[13px] leading-[18px] text-muted">{item.hint}</div>}
          </div>
          <div className="flex-none">{item.end}</div>
        </li>
      ))}
    </ul>
  );
}

export const NONE = <span className="text-muted">None</span>;

// Sample data names nobody.
const SAMPLE_DATA = "Sample data";

/** Who added an activity, as its timeline entry says it. */
export function addedBy(name: string | null | undefined) {
  return name ? `Added by ${name}` : SAMPLE_DATA;
}

/** The quiet lines that end a details panel. Last changed is left out until the record has changed. */
export function AddedAndChanged({ record }: { record: Recorded }) {
  const lines = [{ label: "Added", name: record.created_by_name, at: record.created_at }];
  if (record.updated_at !== record.created_at) {
    lines.push({ label: "Last changed", name: record.updated_by_name, at: record.updated_at });
  }
  return (
    <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 text-[13px] leading-[18px] text-muted">
      {lines.map(({ label, name, at }) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd className="break-words">{`${name ?? SAMPLE_DATA}, ${formatDate(at)}`}</dd>
        </div>
      ))}
    </dl>
  );
}
