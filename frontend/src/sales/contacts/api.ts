import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { client, unwrap, type Schemas } from '../../lib/api/client';
import type { TableParams } from '../../lib/useTableParams';
import { keys } from '../queryKeys';
import type { StatusKey } from '../stages';

export type ContactRow = Schemas['ContactRow'];
export type Contact = Schemas['Contact'];

export function useContacts(p: Pick<TableParams, 'q' | 'sort' | 'order' | 'page' | 'filter'>) {
  const status = (['lead', 'qualified', 'customer'] as const).includes(p.filter as StatusKey)
    ? (p.filter as StatusKey)
    : undefined;
  return useQuery({
    queryKey: keys.contacts(p),
    queryFn: ({ signal }) =>
      unwrap(
        client.GET('/api/contacts', {
          params: { query: { q: p.q || undefined, sort: p.sort, order: p.order, page: p.page, status } },
          signal,
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contact(id),
    queryFn: ({ signal }) => unwrap(client.GET('/api/contacts/{contact_id}', { params: { path: { contact_id: id } }, signal })),
  });
}

/** An organization's contacts, for the main contact picker. */
export function useOrganizationContacts(organizationId: number | null) {
  return useQuery({
    queryKey: keys.contacts({ organization_id: organizationId }),
    queryFn: ({ signal }) =>
      unwrap(
        client.GET('/api/contacts', {
          params: { query: { organization_id: organizationId!, page_size: 100, sort: 'name' } },
          signal,
        }),
      ),
    enabled: organizationId !== null,
  });
}

export const createContact = (body: Schemas['ContactCreate']) => unwrap(client.POST('/api/contacts', { body }));
export const updateContact = (id: number, body: Schemas['ContactUpdate']) =>
  unwrap(client.PATCH('/api/contacts/{contact_id}', { params: { path: { contact_id: id } }, body }));
