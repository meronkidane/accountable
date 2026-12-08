import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type Row,
  type RowData,
} from "@tanstack/react-table";
import { ArrowDown, ArrowDownUp, ArrowUp, Check, Pencil, Search, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import { useLayout } from "../lib/layout";
import { useAddress, type AddressChange } from "../lib/useAddress";
import { EmptyState } from "./EmptyState";
import { LoadFailed } from "./LoadFailed";
import { MoreMenu } from "./MoreMenu";

export const PAGE_SIZE = 50;

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type TableColumn<T> = {
  id: string;
  header: string;
  /** The value shown and searched. Blank values sort last in both directions. */
  value: (row: T) => string | number | null | undefined;
  /** Whether search looks in this column. */
  searchable?: boolean;
  /** Replaces the value when sorting, for orders that aren't alphabetical. */
  sortValue?: (row: T) => number;
  cell?: (row: T) => ReactNode;
  numeric?: boolean;
  /** Tailwind width for columns that need less room than they'd take. */
  width?: string;
  /** "wide" leaves the column out of the medium layout's table (T11). Shown from medium by default. */
  show?: "medium" | "wide";
};

type Props<T extends RowData> = {
  /** Singular and plural words for the messages, such as "organization". */
  noun: string;
  rows: T[] | undefined;
  /** Why rows is undefined, if reading them failed. */
  error?: unknown;
  onRetry?: () => void;
  columns: TableColumn<T>[];
  defaultSort: { id: string; desc: boolean };
  rowId: (row: T) => number;
  rowName: (row: T) => string;
  rowHref: (row: T) => string;
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Filters that sit beside the search box, already applied to rows. */
  filters?: (update: (change: AddressChange) => void) => ReactNode;
  /** True when rows is narrowed by those filters. */
  filtered?: boolean;
  /** Address settings to clear along with the search. */
  clearParams?: string[];
  /** What an item of the compact layout's list shows, usually through ItemLines (T10). */
  listItem: (row: T) => ReactNode;
  /** A late deal's item has the late tint across it. */
  rowTone?: (row: T) => "late" | undefined;
};

/**
 * The two lines of an item in a compact list: the name with its chips on the right, then the
 * rest in muted ink.
 */
export function ItemLines({ name, chips, details }: { name: string; chips?: ReactNode; details?: ReactNode }) {
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
        {chips && <span className="flex flex-none items-center gap-1.5">{chips}</span>}
      </span>
      {details && (
        <span className="flex min-w-0 items-baseline gap-3 text-[13px] leading-[18px] text-muted">{details}</span>
      )}
    </>
  );
}

type SortMenuProps = {
  columns: { id: string; header: string }[];
  sort: { id: string; desc: boolean };
  onSort: (id: string) => void;
};

/**
 * The compact list's Sort button. Its menu lists every column the table can sort by, the
 * current one marked with its direction. Choosing the current one again reverses it.
 */
function SortMenu({ columns, sort, onSort }: SortMenuProps) {
  const current = columns.find((column) => column.id === sort.id);
  const direction = sort.desc ? "descending" : "ascending";
  const Arrow = sort.desc ? ArrowDown : ArrowUp;
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`Sort by ${current?.header ?? ""}, ${direction}`}
        className="btn btn-secondary w-fit gap-1.5 bg-panel"
      >
        <ArrowDownUp size={15} aria-hidden="true" />
        <span aria-hidden="true">Sort: {current?.header}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // Named here rather than by its button, whose name changes with the sort.
          aria-label="Sort by"
          aria-labelledby={undefined}
          className="z-50 min-w-[220px] rounded-card bg-panel p-1.5 text-ink shadow-popover"
        >
          {columns.map((column) => {
            const on = column.id === sort.id;
            return (
              <DropdownMenu.CheckboxItem
                key={column.id}
                checked={on}
                onSelect={() => onSort(column.id)}
                aria-label={on ? `${column.header}, ${direction}` : column.header}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-2.5 font-medium outline-none data-[highlighted]:bg-page touch:h-11"
              >
                <span className="flex-1">{column.header}</span>
                {on && (
                  <>
                    <Arrow size={14} aria-hidden="true" />
                    <Check size={15} aria-hidden="true" />
                  </>
                )}
              </DropdownMenu.CheckboxItem>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function compare(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

function blankToUndefined<V>(value: V | null | undefined | ""): V | undefined {
  return value === null || value === "" ? undefined : (value as V | undefined);
}

type MessagesProps = {
  noun: string;
  rows: unknown[] | undefined;
  error: unknown;
  onRetry: () => void;
  /** Whether a search or filter is hiding rows. */
  narrowed: boolean;
  matching: number;
  onAdd: () => void;
  onClearSearch: () => void;
};

/** What the table says in place of rows: loading, failed, empty or nothing matching. */
function TableMessages({ noun, rows, error, onRetry, narrowed, matching, onAdd, onClearSearch }: MessagesProps) {
  return (
    <>
      <LoadFailed keeping={rows !== undefined} error={error} onRetry={onRetry} />

      {rows !== undefined && rows.length === 0 && !narrowed && (
        <EmptyState message={`No ${noun}s yet. Add the first one.`}>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            Add {noun}
          </button>
        </EmptyState>
      )}

      {rows !== undefined && matching === 0 && narrowed && (
        <EmptyState message={`No ${noun}s match.`}>
          <button type="button" className="btn btn-secondary" onClick={onClearSearch}>
            Clear search
          </button>
        </EmptyState>
      )}

      {rows === undefined && !error && <div className="h-40" aria-busy="true" />}
    </>
  );
}

/** The noun for more than one, as the list's name and the search box's placeholder say it. */
function plural(noun: string) {
  return noun === "activity" ? "activities" : `${noun}s`;
}

type CompactListProps<T extends RowData> = Pick<
  Props<T>,
  "noun" | "rowId" | "rowName" | "rowHref" | "listItem" | "rowTone" | "onEdit" | "onDelete"
> & { rows: T[] };

/** The compact layout's list: each item opens its record, with Edit and Delete in its More menu (T10). */
function CompactList<T extends RowData>({
  noun,
  rows,
  rowId,
  rowName,
  rowHref,
  listItem,
  rowTone,
  onEdit,
  onDelete,
}: CompactListProps<T>) {
  return (
    <ul aria-label={plural(noun)} className="flex flex-col gap-1">
      {rows.map((row) => (
        <li
          key={rowId(row)}
          data-tone={rowTone?.(row)}
          className="flex items-center gap-1 rounded-[10px] pr-1 data-[tone=late]:bg-late-tint"
        >
          <Link
            to={rowHref(row)}
            className="flex min-h-12 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-[10px] px-2.5 py-2"
          >
            {listItem(row)}
          </Link>
          <MoreMenu
            label={`More for ${rowName(row)}`}
            items={[
              { label: "Edit", onSelect: () => onEdit(row) },
              { label: "Delete", onSelect: () => onDelete(row), destructive: true },
            ]}
          />
        </li>
      ))}
    </ul>
  );
}

export function DataTable<T extends RowData>({
  noun,
  rows,
  error,
  onRetry = () => undefined,
  columns,
  defaultSort,
  rowId,
  rowName,
  rowHref,
  onAdd,
  onEdit,
  onDelete,
  filters,
  filtered = false,
  clearParams = [],
  listItem,
  rowTone,
}: Props<T>) {
  const navigate = useNavigate();
  // The only switch of markup by size: a table can't become a list by CSS alone.
  const compact = useLayout() === "compact";
  // While typing, the box keeps its own text, because the address updates a moment
  // later and a box fed from it would drop whatever was typed in between. Null means
  // it shows the address, which it goes back to once the address has settled.
  const [typedSearch, setTypedSearch] = useState<string | null>(null);
  const { params, latest, update } = useAddress(() => setTypedSearch(null));

  function readSort(address: URLSearchParams) {
    const id = address.get("sort");
    return id && columns.some((column) => column.id === id) ? { id, desc: address.get("dir") === "desc" } : defaultSort;
  }

  function readPage(address: URLSearchParams) {
    return Math.max(1, Number.parseInt(address.get("page") ?? "1", 10) || 1);
  }

  const search = params.get("q") ?? "";
  const sort = readSort(params);
  const page = readPage(params);

  const searchText = typedSearch ?? search;

  /** Ascending, then descending. A further click never clears the sort. */
  function toggleSort(id: string) {
    const current = readSort(latest.current);
    const desc = current.id === id ? !current.desc : false;
    update((address) => {
      address.set("sort", id);
      address.set("dir", desc ? "desc" : "asc");
      address.delete("page");
    });
  }

  function setSearch(value: string) {
    setTypedSearch(value);
    update((next) => {
      if (value) next.set("q", value);
      else next.delete("q");
      next.delete("page");
    });
  }

  function clearSearch() {
    update((next) => {
      next.delete("q");
      next.delete("page");
      clearParams.forEach((name) => next.delete(name));
    });
  }

  const columnDefs = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => blankToUndefined(column.value(row)),
        sortUndefined: "last" as const,
        sortDescFirst: false,
        sortFn: column.sortValue
          ? (a: Row<typeof features, T>, b: Row<typeof features, T>) =>
              column.sortValue!(a.original) - column.sortValue!(b.original)
          : (a: Row<typeof features, T>, b: Row<typeof features, T>, id: string) =>
              compare(a.getValue<string | number>(id), b.getValue<string | number>(id)),
      })),
    [columns],
  );

  const searchable = useMemo(
    () => new Set(columns.filter((column) => column.searchable).map((column) => column.id)),
    [columns],
  );

  const data = useMemo(() => rows ?? [], [rows]);

  const table = useTable({
    features,
    columns: columnDefs,
    data,
    getRowId: (row) => String(rowId(row)),
    autoResetPageIndex: false,
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) => searchable.has(column.id),
    state: {
      sorting: [sort],
      globalFilter: search,
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    onGlobalFilterChange: () => undefined,
    onPaginationChange: (updater) => {
      const current = { pageIndex: readPage(latest.current) - 1, pageSize: PAGE_SIZE };
      const next = typeof updater === "function" ? updater(current) : updater;
      update((address) => {
        if (next.pageIndex > 0) address.set("page", String(next.pageIndex + 1));
        else address.delete("page");
      });
    },
  });

  const matching = table.getFilteredRowModel().rows.length;
  const lastPage = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const visible = table.getRowModel().rows;
  const first = (page - 1) * PAGE_SIZE + 1;

  // Deleting the last row on the last page, or an old link, can leave the address
  // past the end, where there'd be no rows and no paging to get back with.
  useEffect(() => {
    if (rows === undefined || page <= lastPage) return;
    update((address) => {
      if (lastPage > 1) address.set("page", String(lastPage));
      else address.delete("page");
    });
  });

  const cells = new Map(columns.map((column) => [column.id, column]));

  return (
    <div className="flex flex-col gap-2.5 px-4 pb-4 md:px-5">
      {/* Compact: the search box across the width, then the Sort button, then any filter. */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-3">
        <div className="relative w-full md:w-[320px]">
          <Search size={16} aria-hidden="true" className="absolute top-[11px] left-3 text-muted touch:top-[14px]" />
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Search ${plural(noun)}`}
            aria-label={`Search ${noun}s`}
            className="input bg-panel pl-9"
          />
        </div>
        {compact && matching > 0 && <SortMenu columns={columns} sort={sort} onSort={toggleSort} />}
        {filters?.(update)}
      </div>

      <div className="panel p-2">
        <TableMessages
          noun={noun}
          rows={rows}
          error={error}
          onRetry={onRetry}
          narrowed={search !== "" || filtered}
          matching={matching}
          onAdd={onAdd}
          onClearSearch={clearSearch}
        />

        {matching > 0 && compact && (
          <CompactList
            noun={noun}
            rows={visible.map((row) => row.original)}
            rowId={rowId}
            rowName={rowName}
            rowHref={rowHref}
            listItem={listItem}
            rowTone={rowTone}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        )}

        {matching > 0 && !compact && (
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {table.getHeaderGroups()[0].headers.map((header) => {
                  const column = cells.get(header.column.id)!;
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                      className={`h-9 px-2.5 text-[13px] font-semibold touch:h-11 ${column.numeric ? "text-right" : "text-left"} ${column.width ?? ""} ${column.show === "wide" ? "max-lg:hidden" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column.id)}
                        className={`inline-flex items-center gap-1 rounded touch:min-h-11 touch:min-w-11 ${column.numeric ? "flex-row-reverse" : ""}`}
                      >
                        {column.header}
                        {sorted === "asc" && <ArrowUp size={13} aria-hidden="true" />}
                        {sorted === "desc" && <ArrowDown size={13} aria-hidden="true" />}
                      </button>
                    </th>
                  );
                })}
                <th scope="col" className="w-[84px]">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => navigate(rowHref(row.original))}
                  className="group h-11 cursor-pointer hover:bg-page touch:h-12"
                >
                  {row.getAllCells().map((cell, index) => {
                    const column = cells.get(cell.column.id)!;
                    const shown = column.cell ? column.cell(row.original) : (column.value(row.original) ?? "");
                    return (
                      <td
                        key={cell.id}
                        className={`truncate px-2.5 first:rounded-l-[10px] ${column.numeric ? "num text-right text-[13px]" : ""} ${column.show === "wide" ? "max-lg:hidden" : ""}`}
                      >
                        {index === 0 ? (
                          <Link
                            to={rowHref(row.original)}
                            onClick={(event) => event.stopPropagation()}
                            className="block truncate rounded font-medium touch:py-3.5"
                          >
                            {shown}
                          </Link>
                        ) : (
                          shown
                        )}
                      </td>
                    );
                  })}
                  <td className="rounded-r-[10px] pr-1 text-right whitespace-nowrap">
                    <button
                      type="button"
                      aria-label={`Edit ${rowName(row.original)}`}
                      className="icon-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(row.original);
                      }}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${rowName(row.original)}`}
                      className="icon-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(row.original);
                      }}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {matching > PAGE_SIZE && (
          // Compact: Previous and Next either side of the page number, under the list.
          <div className="flex items-center justify-between gap-3 px-1 pt-2.5 pb-1 md:justify-end md:px-2.5">
            <span className="num text-[13px] text-muted max-md:order-2">
              <span className="md:hidden">
                Page {page} of {lastPage}
              </span>
              <span className="max-md:hidden">
                {first}-{Math.min(first + PAGE_SIZE - 1, matching)} of {matching}
              </span>
            </span>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => table.previousPage()}
              className="btn btn-secondary max-md:order-1"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => table.nextPage()}
              className="btn btn-secondary max-md:order-3"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
