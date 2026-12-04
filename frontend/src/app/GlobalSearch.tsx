// Search everywhere (SRCH): a combobox in the top bar, with results grouped by kind.
// Ctrl+K or ⌘K jumps to it, the arrow keys move through the results, Enter opens one, Escape closes.
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { client, unwrap } from '../lib/api/client';
import { count, money } from '../lib/format';
import { keys } from '../sales/queryKeys';
import { STAGE, type StageKey } from '../sales/stages';
import { announce } from './a11y';

interface ResultOption {
  key: string;
  label: string;
  detail?: string;
  href: string;
  showAll?: boolean;
}

interface Group {
  id: string;
  label: string;
  options: ResultOption[];
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function useDebounced<T>(value: T, ms = 200): T {
  const [current, setCurrent] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setCurrent(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return current;
}

export function GlobalSearch() {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const id = useId();
  const q = useDebounced(text.trim(), 200);

  const { data, isFetching } = useQuery({
    queryKey: keys.search(q),
    queryFn: ({ signal }) => unwrap(client.GET('/api/search', { params: { query: { q } }, signal })),
    enabled: q.length > 0,
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const groups: Group[] = useMemo(() => {
    if (!data || !q) return [];
    const enc = encodeURIComponent(q);
    const make = (
      gid: string,
      label: string,
      noun: string,
      path: string,
      group: { items: { id: number; name: string; detail?: string | null; stage?: string | null; value?: number | null }[]; total: number },
      detail: (item: { detail?: string | null; stage?: string | null; value?: number | null }) => string | undefined,
    ): Group => ({
      id: gid,
      label,
      options: [
        ...group.items.map((item) => ({
          key: `${gid}-${item.id}`,
          label: item.name,
          detail: detail(item),
          href: `/${path}/${item.id}`,
        })),
        ...(group.total > group.items.length
          ? [{ key: `${gid}-all`, label: `Show all ${count(group.total)} ${noun}`, href: `/${path}?q=${enc}`, showAll: true }]
          : []),
      ],
    });
    return [
      make('orgs', 'Organizations', 'organizations', 'organizations', data.organizations, (i) => i.detail ?? undefined),
      make('contacts', 'Contacts', 'contacts', 'contacts', data.contacts, (i) => i.detail ?? undefined),
      make('deals', 'Deals', 'deals', 'deals', data.deals, (i) =>
        i.stage ? `${STAGE[i.stage as StageKey].name} · ${money(i.value ?? 0)}` : undefined,
      ),
    ].filter((g) => g.options.length > 0);
  }, [data, q]);

  const options = groups.flatMap((g) => g.options);
  const total = data ? data.organizations.total + data.contacts.total + data.deals.total : 0;
  const settled = !!data && data.q === q && q.length > 0;
  const showPopup = open && text.trim().length > 0 && (settled || options.length > 0);

  useEffect(() => {
    setActive(0);
    if (settled) announce(total === 0 ? `Nothing matches "${q}".` : `${count(total)} ${total === 1 ? 'result' : 'results'}.`);
  }, [settled, total, q]);

  const go = (option: ResultOption | undefined) => {
    if (!option) return;
    setOpen(false);
    setText('');
    navigate(option.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (options.length ? (a + 1) % options.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (options.length ? (a - 1 + options.length) % options.length : 0));
    } else if (e.key === 'Enter') {
      if (showPopup && options[active]) {
        e.preventDefault();
        go(options[active]);
      }
    } else if (e.key === 'Escape') {
      if (showPopup) {
        e.preventDefault();
        setOpen(false);
      } else {
        setText('');
      }
    }
  };

  const listId = `${id}-results`;
  const activeId = showPopup && options[active] ? `${id}-${options[active].key}` : undefined;
  let index = -1;

  return (
    <div role="search" className="relative w-full max-w-[30rem] min-w-0">
      <div className="flex h-11.5 items-center gap-2.5 rounded-control border border-control bg-surface pr-2 pl-4 text-ink-muted focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2 focus-within:outline-focus">
        <Search aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Search organizations, contacts and deals"
          aria-expanded={showPopup}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-busy={isFetching || undefined}
          placeholder="Search organizations, contacts and deals"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted"
        />
        <kbd aria-hidden className="hidden rounded-md bg-page px-1.5 py-1 font-mono text-tiny font-medium text-ink-muted sm:block">
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Search results"
        hidden={!showPopup}
        className="absolute top-full right-0 left-0 z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-control bg-surface p-2 shadow-lifted"
      >
        {showPopup && options.length === 0 && (
          <p role="presentation" className="px-3 py-3 text-list text-ink-muted">
            Nothing matches "{q}".
          </p>
        )}
        {showPopup &&
          groups.map((group) => (
            <div key={group.id} role="group" aria-labelledby={`${id}-${group.id}`} className="py-1">
              <p id={`${id}-${group.id}`} role="presentation" className="px-3 pt-1 pb-1 text-small font-semibold text-ink-muted">
                {group.label}
              </p>
              {group.options.map((option) => {
                index += 1;
                const mine = index;
                return (
                  <div
                    key={option.key}
                    id={`${id}-${option.key}`}
                    role="option"
                    aria-selected={mine === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(option)}
                    onMouseMove={() => setActive(mine)}
                    className={`flex min-h-10 cursor-pointer flex-col justify-center rounded-lg px-3 py-1.5 ${
                      mine === active ? 'bg-page' : ''
                    } ${option.showAll ? 'text-list font-semibold text-cerulean-text' : ''}`}
                  >
                    <span className="text-list font-medium">{option.label}</span>
                    {option.detail && <span className="text-small text-ink-muted">{option.detail}</span>}
                  </div>
                );
              })}
            </div>
          ))}
      </div>
    </div>
  );
}
