// A real table with column headings. The sort buttons sit inside the headings, which report
// the sort order to screen readers through aria-sort (TABLE-2).
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../Button';
import { EmptyState } from '../EmptyState';
import { Skeleton } from '../Skeleton';

export interface ColumnDef<T> {
  key: string;
  label: string;
  /** Hidden visually, still read out: for the actions column. */
  hiddenLabel?: boolean;
  sortable?: boolean;
  numeric?: boolean;
  className?: string;
  render: (row: T) => ReactNode;
}

export function DataTable<T extends { id: number }>({
  caption,
  columns,
  rows,
  sort,
  order,
  onSort,
  isLoading,
  emptyTitle,
  filtered,
  onClear,
}: {
  caption: string;
  columns: ColumnDef<T>[];
  rows: T[] | undefined;
  sort: string;
  order: 'asc' | 'desc';
  onSort: (key: string) => void;
  isLoading?: boolean;
  emptyTitle: string;
  /** True when a search or filter is why the table might be empty */
  filtered?: boolean;
  onClear?: () => void;
}) {
  const empty = !isLoading && rows && rows.length === 0;
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="group" aria-label={caption}>
      <table className="w-full min-w-[48rem] border-collapse text-list">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            {columns.map((col) => {
              const sorted = sort === col.key;
              const ariaSort = col.sortable ? (sorted ? (order === 'asc' ? 'ascending' : 'descending') : 'none') : undefined;
              const Icon = sorted ? (order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={`px-3 py-2 text-small font-semibold text-ink-muted ${col.numeric ? 'text-right' : 'text-left'} ${col.className ?? ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={`-mx-2 inline-flex min-h-8 items-center gap-1 rounded-lg px-2 hover:bg-page hover:text-ink ${sorted ? 'text-ink' : ''} ${col.numeric ? 'flex-row-reverse' : ''}`}
                    >
                      {col.label}
                      <Icon aria-hidden size={14} strokeWidth={1.75} className={sorted ? '' : 'opacity-50'} />
                    </button>
                  ) : col.hiddenLabel ? (
                    <span className="sr-only">{col.label}</span>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: 8 }, (_, i) => (
              <tr key={i} className="border-b border-line" aria-hidden>
                {columns.map((col) => (
                  <td key={col.key} className="px-3 py-3">
                    <Skeleton className="h-5" />
                  </td>
                ))}
              </tr>
            ))}
          {rows?.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0 hover:bg-page/60">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3 py-2.5 align-middle ${col.numeric ? 'num text-right' : ''} ${col.className ?? ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {empty && (
        <EmptyState title={filtered ? 'Nothing matches' : emptyTitle}>
          {filtered && onClear && (
            <Button variant="secondary" onPress={onClear}>
              Clear the search and filter
            </Button>
          )}
        </EmptyState>
      )}
    </div>
  );
}
