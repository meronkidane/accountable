// Today's date as the backend decides it, so the browser and the server always agree (3.1).
import { useQuery } from '@tanstack/react-query';
import { client, unwrap } from './api/client';
import { toDay } from './format';

export function useToday(): string {
  const { data } = useQuery({
    queryKey: ['health'],
    queryFn: () => unwrap(client.GET('/api/health')),
    staleTime: 60_000,
  });
  return data?.today ?? toDay(new Date());
}

export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return toDay(new Date(y, m - 1, d + days));
}
