// The table's search box, which waits 200 ms after the last key before it asks (3.9), and its filter.
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function TableToolbar({
  label,
  q,
  onSearch,
  children,
}: {
  label: string;
  q: string;
  onSearch: (q: string) => void;
  children?: ReactNode;
}) {
  const [value, setValue] = useState(q);
  const timer = useRef<number | undefined>(undefined);
  const last = useRef(q);

  useEffect(() => {
    // The address changed, from Back or from Clear.
    if (q !== last.current) {
      last.current = q;
      setValue(q);
    }
  }, [q]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const change = (next: string) => {
    setValue(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      last.current = next.trim();
      onSearch(next.trim());
    }, 200);
  };

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div role="search" className="flex h-11 w-full max-w-[22rem] items-center gap-2 rounded-control border border-control bg-surface pr-1.5 pl-3.5 text-ink-muted focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2 focus-within:outline-focus">
        <Search aria-hidden size={16} strokeWidth={1.75} />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          value={value}
          onChange={(e) => change(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear the search"
            onClick={() => {
              window.clearTimeout(timer.current);
              setValue('');
              last.current = '';
              onSearch('');
            }}
            className="grid size-8 place-items-center rounded-lg hover:bg-page hover:text-ink"
          >
            <X aria-hidden size={16} strokeWidth={1.75} />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
