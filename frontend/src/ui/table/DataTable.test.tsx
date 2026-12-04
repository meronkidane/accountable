import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { DataTable } from './DataTable';

const rows = [
  { id: 1, name: 'A' },
  { id: 2, name: 'B' },
];

function Table({ data = rows, filtered = false, onClear = () => {} }: { data?: typeof rows; filtered?: boolean; onClear?: () => void }) {
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  return (
    <DataTable
      caption="Things"
      columns={[
        { key: 'name', label: 'Name', sortable: true, render: (r) => r.name },
        { key: 'value', label: 'Value', sortable: true, numeric: true, render: () => '$1' },
      ]}
      rows={data}
      sort={sort}
      order={order}
      onSort={(key) => {
        if (key === sort) setOrder(order === 'asc' ? 'desc' : 'asc');
        else {
          setSort(key);
          setOrder('asc');
        }
      }}
      emptyTitle="No things yet"
      filtered={filtered}
      onClear={onClear}
    />
  );
}

describe('the data table (TABLE-2, TABLE-6)', () => {
  it('clicking a heading sorts, clicking again reverses, and aria-sort follows', async () => {
    const user = userEvent.setup();
    render(<Table />);
    const name = screen.getByRole('columnheader', { name: /Name/ });
    const value = screen.getByRole('columnheader', { name: /Value/ });
    expect(name).toHaveAttribute('aria-sort', 'ascending');
    expect(value).toHaveAttribute('aria-sort', 'none');
    await user.click(screen.getByRole('button', { name: /Value/ }));
    expect(value).toHaveAttribute('aria-sort', 'ascending');
    expect(name).toHaveAttribute('aria-sort', 'none');
    await user.click(screen.getByRole('button', { name: /Value/ }));
    expect(value).toHaveAttribute('aria-sort', 'descending');
  });

  it('an empty table says so', () => {
    render(<Table data={[]} />);
    expect(screen.getByText('No things yet')).toBeInTheDocument();
  });

  it('when a search is the reason, it offers to clear it', async () => {
    const onClear = vi.fn();
    render(<Table data={[]} filtered onClear={onClear} />);
    expect(screen.getByText('Nothing matches')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search and filter' }));
    expect(onClear).toHaveBeenCalled();
  });
});
