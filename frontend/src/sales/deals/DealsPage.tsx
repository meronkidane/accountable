import { Link } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { date, money, percent } from '../../lib/format';
import { useTableParams } from '../../lib/useTableParams';
import { Select } from '../../ui/fields';
import { DataTable, type ColumnDef } from '../../ui/table/DataTable';
import { Pagination } from '../../ui/table/Pagination';
import { TableToolbar } from '../../ui/table/TableToolbar';
import { LateBadge, StageBadge } from '../badges';
import { useForms } from '../forms';
import { RowActions } from '../RowActions';
import { STAGES } from '../stages';
import { useListAnnouncement } from '../useListAnnouncement';
import { useDeals, type DealRow } from './api';

const FILTERS = [
  { id: 'all', name: 'All' },
  { id: 'open', name: 'Open' },
  { id: 'late', name: 'Late' },
  ...STAGES.map((s) => ({ id: s.key, name: s.name })),
];

export default function DealsPage() {
  const t = useTableParams({ sort: 'name', filter: 'all' });
  const list = useDeals(t);
  const forms = useForms();
  useListAnnouncement(list.data?.total, 'deal', `${t.q}|${t.filter}`, list.isFetching);

  const columns: ColumnDef<DealRow>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (d) => (
        <Link to={`/deals/${d.id}`} className="font-semibold hover:underline focus-visible:underline">
          {d.name}
        </Link>
      ),
    },
    {
      key: 'organization',
      label: 'Organization',
      sortable: true,
      render: (d) => (
        <Link to={`/organizations/${d.organization.id}`} className="hover:underline">
          {d.organization.name}
        </Link>
      ),
    },
    {
      key: 'contact',
      label: 'Main contact',
      sortable: true,
      render: (d) => (
        <Link to={`/contacts/${d.contact.id}`} className="hover:underline">
          {d.contact.name}
        </Link>
      ),
    },
    { key: 'stage', label: 'Stage', sortable: true, render: (d) => <StageBadge stage={d.stage} /> },
    { key: 'value', label: 'Value', sortable: true, numeric: true, render: (d) => money(d.value) },
    { key: 'probability', label: 'Probability', sortable: true, numeric: true, render: (d) => percent(d.probability) },
    {
      key: 'close_date',
      label: 'Close date',
      sortable: true,
      render: (d) => (
        <span className="flex flex-wrap items-center gap-2 whitespace-nowrap">
          <span className="num">{date(d.close_date)}</span>
          {d.is_late && <LateBadge />}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      hiddenLabel: true,
      className: 'w-24',
      render: (d) => <RowActions name={d.name} onEdit={() => forms.editDeal(d)} onDelete={() => forms.remove('deal', d.id, d.name)} />,
    },
  ];

  return (
    <>
      <PageHeader title="Deals" />
      <section aria-label="Deals table" className="rounded-panel bg-surface p-4 sm:p-6">
        <TableToolbar label="Search deals" q={t.q} onSearch={(q) => t.update({ q }, { replace: true })}>
          <Select label="Show" className="w-44" options={FILTERS} value={t.filter} onChange={(filter) => t.update({ filter })} />
        </TableToolbar>
        <DataTable
          caption="Deals"
          columns={columns}
          rows={list.data?.items}
          isLoading={list.isLoading}
          sort={t.sort}
          order={t.order}
          onSort={t.toggleSort}
          emptyTitle="No deals yet"
          filtered={!!t.q || t.filter !== 'all'}
          onClear={() => t.update({ q: '', filter: 'all' })}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={t.page} pageSize={list.data.page_size} total={list.data.total} noun="deals" onPage={(page) => t.update({ page })} />
        )}
      </section>
    </>
  );
}
