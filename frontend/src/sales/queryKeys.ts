// The query keys, and what each change refreshes. Every sales query starts with 'sales', so any
// change refreshes them all: a move on the board also refreshes the dashboard, the deals and the deal.
import type { QueryClient } from '@tanstack/react-query';

export const keys = {
  all: ['sales'] as const,
  dashboard: () => ['sales', 'dashboard'] as const,
  followUps: () => ['sales', 'follow-ups'] as const,
  pipeline: () => ['sales', 'pipeline'] as const,
  search: (q: string) => ['sales', 'search', q] as const,
  organizations: (params: object) => ['sales', 'organizations', 'list', params] as const,
  organization: (id: number) => ['sales', 'organizations', id] as const,
  contacts: (params: object) => ['sales', 'contacts', 'list', params] as const,
  contact: (id: number) => ['sales', 'contacts', id] as const,
  deals: (params: object) => ['sales', 'deals', 'list', params] as const,
  deal: (id: number) => ['sales', 'deals', id] as const,
  timeline: (kind: 'deal' | 'contact', id: number) => ['sales', 'timeline', kind, id] as const,
  deleteCheck: (kind: string, id: number) => ['sales', 'delete-check', kind, id] as const,
};

/** After any change: refresh every sales query, except the ones named. */
export function refreshAfterChange(queryClient: QueryClient, options: { except?: readonly unknown[][] } = {}) {
  const except = options.except ?? [];
  return queryClient.invalidateQueries({
    queryKey: keys.all,
    predicate: (query) =>
      !except.some((key) => key.every((part, i) => JSON.stringify(query.queryKey[i]) === JSON.stringify(part))),
  });
}
