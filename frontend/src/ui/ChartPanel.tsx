// Around each chart: its name, a one-sentence summary, and a "Show as table" switch (DASH-9).
import { BarChart3, Table2 } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { ToggleButton } from 'react-aria-components';

export interface ChartTable {
  columns: { label: string; numeric?: boolean }[];
  rows: { key: string; cells: ReactNode[] }[];
}

export function ChartPanel({
  title,
  subtitle,
  summary,
  table,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  summary: string;
  table: ChartTable;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} aria-describedby={`${id}-summary`} className="min-w-0 rounded-panel bg-surface p-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-panel font-semibold">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-small text-ink-muted">{subtitle}</p>}
          <p id={`${id}-summary`} className="sr-only">
            {summary}
          </p>
        </div>
        <ToggleButton
          isSelected={asTable}
          onChange={setAsTable}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-small font-medium text-ink-muted outline-none hover:bg-page hover:text-ink data-[focus-visible]:outline-2 data-[focus-visible]:outline-solid data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-focus data-[selected]:bg-page data-[selected]:text-ink"
        >
          {asTable ? <BarChart3 aria-hidden size={16} strokeWidth={1.75} /> : <Table2 aria-hidden size={16} strokeWidth={1.75} />}
          Show as table
        </ToggleButton>
      </header>
      {asTable ? (
        <div className="relative overflow-x-auto">
          <table className="w-full border-collapse text-list">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b border-line">
                {table.columns.map((c) => (
                  <th key={c.label} scope="col" className={`px-2 py-2 text-small font-semibold text-ink-muted ${c.numeric ? 'text-right' : 'text-left'}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r.key} className="border-b border-line last:border-0">
                  {r.cells.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className="px-2 py-2 text-left font-medium">
                        {cell}
                      </th>
                    ) : (
                      <td key={i} className={`px-2 py-2 ${table.columns[i]?.numeric ? 'num text-right' : ''}`}>
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div aria-hidden={false}>{children}</div>
      )}
    </section>
  );
}
