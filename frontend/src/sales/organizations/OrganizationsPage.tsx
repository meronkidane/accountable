import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { count, money } from '../../lib/format';
import { useTableParams } from '../../lib/useTableParams';
import { Button } from '../../ui/Button';
import { DataTable, type ColumnDef } from '../../ui/table/DataTable';
import { Pagination } from '../../ui/table/Pagination';
import { TableToolbar } from '../../ui/table/TableToolbar';
import { useForms } from '../forms';
import { RowActions } from '../RowActions';
import { useListAnnouncement } from '../useListAnnouncement';
import { useOrganizations, type OrganizationRow } from './api';

export default function OrganizationsPage() {
  const t = useTableParams({ sort: 'name' });
  const list = useOrganizations(t);
  const forms = useForms();
  useListAnnouncement(list.data?.total, 'organization', `${t.q}`, list.isFetching);

  const columns: ColumnDef<OrganizationRow>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (o) => (
        <Link to={`/organizations/${o.id}`} className="font-semibold hover:underline focus-visible:underline">
          {o.name}
        </Link>
      ),
    },
    { key: 'industry', label: 'Industry', sortable: true, render: (o) => o.industry ?? '' },
    {
      key: 'website',
      label: 'Website',
      sortable: true,
      render: (o) => (o.website ? <span className="text-ink-muted">{o.website.replace(/^https?:\/\//, '')}</span> : ''),
    },
    { key: 'contacts', label: 'Contacts', sortable: true, numeric: true, render: (o) => count(o.contacts) },
    { key: 'open_deals', label: 'Open deals', sortable: true, numeric: true, render: (o) => count(o.open_deals) },
    { key: 'open_value', label: 'Open pipeline', sortable: true, numeric: true, render: (o) => money(o.open_value) },
    {
      key: 'actions',
      label: 'Actions',
      hiddenLabel: true,
      className: 'w-24',
      render: (o) => (
        <RowActions
          name={o.name}
          onEdit={() => forms.editOrganization(o.id)}
          onDelete={() => forms.remove('organization', o.id, o.name)}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Organizations"
        actions={
          <Button variant="secondary" onPress={() => forms.newOrganization()}>
            <Plus aria-hidden size={18} strokeWidth={2} />
            New organization
          </Button>
        }
      />
      <section aria-label="Organizations table" className="rounded-panel bg-surface p-4 sm:p-6">
        <TableToolbar label="Search organizations" q={t.q} onSearch={(q) => t.update({ q }, { replace: true })} />
        <DataTable
          caption="Organizations"
          columns={columns}
          rows={list.data?.items}
          isLoading={list.isLoading}
          sort={t.sort}
          order={t.order}
          onSort={t.toggleSort}
          emptyTitle="No organizations yet"
          filtered={!!t.q}
          onClear={() => t.update({ q: '' })}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={t.page} pageSize={list.data.page_size} total={list.data.total} noun="organizations" onPage={(page) => t.update({ page })} />
        )}
      </section>
    </>
  );
}
