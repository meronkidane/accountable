import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import type { TableParams } from '../../lib/useTableParams';
import { keys } from '../queryKeys';

export type OrganizationRow = Schemas['OrganizationRow'];
export type Organization = Schemas['Organization'];
export type OrganizationInput = Schemas['OrganizationCreate'];

export function useOrganizations(p: Pick<TableParams, 'q' | 'sort' | 'order' | 'page'>) {
  return useQuery({
    queryKey: keys.organizations(p),
    queryFn: ({ signal }) =>
      unwrap(
        client.GET('/api/organizations', {
          params: { query: { q: p.q || undefined, sort: p.sort, order: p.order, page: p.page } },
          signal,
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: ({ signal }) => unwrap(client.GET('/api/organizations/{org_id}', { params: { path: { org_id: id } }, signal })),
  });
}

/** For the organization comboboxes: the first 20 that match. */
export function useOrganizationOptions(q: string) {
  return useQuery({
    queryKey: keys.organizations({ q, picker: true }),
    queryFn: ({ signal }) =>
      unwrap(client.GET('/api/organizations', { params: { query: { q: q || undefined, page_size: 20 } }, signal })),
    placeholderData: keepPreviousData,
  });
}

export const createOrganization = (body: OrganizationInput) => unwrap(client.POST('/api/organizations', { body }));
export const updateOrganization = (id: number, body: Schemas['OrganizationUpdate']) =>
  unwrap(client.PATCH('/api/organizations/{org_id}', { params: { path: { org_id: id } }, body }));
