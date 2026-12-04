import { useQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import { keys } from '../queryKeys';

export type PipelineData = Schemas['Pipeline'];
export type CardData = Schemas['Card'];

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline(),
    queryFn: ({ signal }) => unwrap(client.GET('/api/pipeline', { signal })),
    staleTime: 0,
  });
}
