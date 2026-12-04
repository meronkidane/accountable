import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import type { TableParams } from '../../lib/useTableParams';
import { keys } from '../queryKeys';

export type DealRow = Schemas['DealRow'];
export type Deal = Schemas['Deal'];
export type DealSaved = Schemas['DealSaved'];
export const DEAL_FILTERS = ['all', 'open', 'late', 'new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type DealFilter = (typeof DEAL_FILTERS)[number];

export function useDeals(p: Pick<TableParams, 'q' | 'sort' | 'order' | 'page' | 'filter'>) {
  const filter = (DEAL_FILTERS as readonly string[]).includes(p.filter) ? (p.filter as DealFilter) : 'all';
  return useQuery({
    queryKey: keys.deals(p),
    queryFn: ({ signal }) =>
      unwrap(
        client.GET('/api/deals', {
          params: { query: { q: p.q || undefined, sort: p.sort, order: p.order, page: p.page, filter } },
          signal,
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.deal(id),
    queryFn: ({ signal }) => unwrap(client.GET('/api/deals/{deal_id}', { params: { path: { deal_id: id } }, signal })),
  });
}

export const createDeal = (body: Schemas['DealCreate']) => unwrap(client.POST('/api/deals', { body }));
export const updateDeal = (id: number, body: Schemas['DealUpdate']) =>
  unwrap(client.PATCH('/api/deals/{deal_id}', { params: { path: { deal_id: id } }, body }));
export const moveDeal = (id: number, body: Schemas['MoveRequest']) =>
  unwrap(client.POST('/api/deals/{deal_id}/move', { params: { path: { deal_id: id } }, body }));
