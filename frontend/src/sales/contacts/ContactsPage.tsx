import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { useTableParams } from '../../lib/useTableParams';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/fields';
import { DataTable, type ColumnDef } from '../../ui/table/DataTable';
import { Pagination } from '../../ui/table/Pagination';
import { TableToolbar } from '../../ui/table/TableToolbar';
import { StatusBadge } from '../badges';
import { useForms } from '../forms';
import { RowActions } from '../RowActions';
import { STATUSES } from '../stages';
import { useListAnnouncement } from '../useListAnnouncement';
import { useContacts, type ContactRow } from './api';

const FILTERS = [{ id: 'all', name: 'All' }, ...STATUSES.map((s) => ({ id: s.key, name: s.plural }))];

export default function ContactsPage() {
  const t = useTableParams({ sort: 'name', filter: 'all' });
  const list = useContacts(t);
  const forms = useForms();
  useListAnnouncement(list.data?.total, 'contact', `${t.q}|${t.filter}`, list.isFetching);

  const columns: ColumnDef<ContactRow>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (c) => (
        <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline focus-visible:underline">
          {c.name}
        </Link>
      ),
    },
    { key: 'status', label: 'Status', sortable: true, render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'organization',
      label: 'Organization',
      sortable: true,
      render: (c) => (
        <Link to={`/organizations/${c.organization.id}`} className="hover:underline">
          {c.organization.name}
        </Link>
      ),
    },
    { key: 'job_title', label: 'Job title', sortable: true, render: (c) => c.job_title ?? '' },
    {
      key: 'email',
      label: 'Email',
      sortable: true,
      render: (c) => (c.email ? <span className="text-ink-muted">{c.email}</span> : ''),
    },
    { key: 'phone', label: 'Phone', sortable: true, render: (c) => <span className="num whitespace-nowrap">{c.phone ?? ''}</span> },
    {
      key: 'actions',
      label: 'Actions',
      hiddenLabel: true,
      className: 'w-24',
      render: (c) => (
        <RowActions name={c.name} onEdit={() => forms.editContact(c)} onDelete={() => forms.remove('contact', c.id, c.name)} />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Contacts"
        actions={
          <Button variant="secondary" onPress={() => forms.newContact({})}>
            <Plus aria-hidden size={18} strokeWidth={2} />
            New contact
          </Button>
        }
      />
      <section aria-label="Contacts table" className="rounded-panel bg-surface p-4 sm:p-6">
        <TableToolbar label="Search contacts" q={t.q} onSearch={(q) => t.update({ q }, { replace: true })}>
          <Select
            label="Status"
            className="w-44"
            options={FILTERS}
            value={t.filter}
            onChange={(filter) => t.update({ filter })}
          />
        </TableToolbar>
        <DataTable
          caption="Contacts"
          columns={columns}
          rows={list.data?.items}
          isLoading={list.isLoading}
          sort={t.sort}
          order={t.order}
          onSort={t.toggleSort}
          emptyTitle="No contacts yet"
          filtered={!!t.q || t.filter !== 'all'}
          onClear={() => t.update({ q: '', filter: 'all' })}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={t.page} pageSize={list.data.page_size} total={list.data.total} noun="contacts" onPage={(page) => t.update({ page })} />
        )}
      </section>
    </>
  );
}
