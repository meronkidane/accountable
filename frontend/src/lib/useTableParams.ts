// Search, filter, sort and page, kept in the page's address (TABLE-4).
import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

export type Order = 'asc' | 'desc';

export interface TableParams {
  q: string;
  sort: string;
  order: Order;
  page: number;
  filter: string;
}

export function useTableParams(defaults: { sort: string; filter?: string }) {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') ?? '1');
  const value: TableParams = {
    q: params.get('q') ?? '',
    sort: params.get('sort') ?? defaults.sort,
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    filter: params.get('filter') ?? defaults.filter ?? '',
  };

  const update = useCallback(
    (changes: Partial<TableParams>, options: { replace?: boolean } = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, raw] of Object.entries(changes)) {
            const v = String(raw ?? '');
            const isDefault =
              v === '' ||
              (key === 'page' && v === '1') ||
              (key === 'order' && v === 'asc') ||
              (key === 'sort' && v === defaults.sort) ||
              (key === 'filter' && v === (defaults.filter ?? ''));
            if (isDefault) next.delete(key);
            else next.set(key, v);
          }
          // A new search, filter or sort starts again at page 1.
          if (('q' in changes || 'filter' in changes || 'sort' in changes || 'order' in changes) && !('page' in changes)) {
            next.delete('page');
          }
          return next;
        },
        { replace: options.replace ?? false },
      );
    },
    [setParams, defaults.sort, defaults.filter],
  );

  const toggleSort = useCallback(
    (column: string) => {
      if (value.sort === column) update({ sort: column, order: value.order === 'asc' ? 'desc' : 'asc' });
      else update({ sort: column, order: 'asc' });
    },
    [update, value.sort, value.order],
  );

  return { ...value, update, toggleSort };
}
