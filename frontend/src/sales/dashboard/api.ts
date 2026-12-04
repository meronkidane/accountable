import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import { keys } from '../queryKeys';

export type DashboardData = Schemas['Dashboard'];
export type FollowUp = Schemas['FollowUp'];
export const FOLLOW_UPS_PAGE = 20;

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard(),
    queryFn: ({ signal }) => unwrap(client.GET('/api/dashboard', { signal })),
    staleTime: 0,
  });
}

export function useFollowUps() {
  return useInfiniteQuery({
    queryKey: keys.followUps(),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      unwrap(client.GET('/api/follow-ups', { params: { query: { offset: pageParam, limit: FOLLOW_UPS_PAGE } }, signal })),
    getNextPageParam: (last) =>
      last.offset + last.items.length < last.counts.total ? last.offset + FOLLOW_UPS_PAGE : undefined,
    staleTime: 0,
  });
}
