import { useInfiniteQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import { keys } from '../queryKeys';

export type TimelineEntry = Schemas['TimelineEntry'];
export type Activity = Schemas['Activity'];
const PAGE = 50;

export function useTimeline(kind: 'deal' | 'contact', id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      kind === 'deal'
        ? unwrap(
            client.GET('/api/deals/{deal_id}/timeline', {
              params: { path: { deal_id: id }, query: { offset: pageParam, limit: PAGE } },
              signal,
            }),
          )
        : unwrap(
            client.GET('/api/contacts/{contact_id}/timeline', {
              params: { path: { contact_id: id }, query: { offset: pageParam, limit: PAGE } },
              signal,
            }),
          ),
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + PAGE : undefined),
  });
}

export const createActivity = (body: Schemas['ActivityCreate']) => unwrap(client.POST('/api/activities', { body }));
export const updateActivity = (id: number, body: Schemas['ActivityUpdate']) =>
  unwrap(client.PATCH('/api/activities/{activity_id}', { params: { path: { activity_id: id } }, body }));
export const deleteActivity = (id: number) =>
  unwrap(client.DELETE('/api/activities/{activity_id}', { params: { path: { activity_id: id } } }));
