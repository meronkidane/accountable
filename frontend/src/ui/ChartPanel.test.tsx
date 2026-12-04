import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChartPanel } from './ChartPanel';

describe('chart panels (DASH-9)', () => {
  const panel = (
    <ChartPanel
      title="Won by month"
      summary="Revenue won by month. Highest in October, $96,500."
      table={{ columns: [{ label: 'Month' }, { label: 'Revenue won', numeric: true }], rows: [{ key: 'oct', cells: ['October', '$96,500'] }] }}
    >
      <svg data-testid="chart" />
    </ChartPanel>
  );

  it('has a name and a summary for screen readers', () => {
    render(panel);
    const region = screen.getByRole('region', { name: 'Won by month' });
    expect(region).toHaveAccessibleDescription('Revenue won by month. Highest in October, $96,500.');
  });

  it('Show as table swaps the chart for a table and back', async () => {
    const user = userEvent.setup();
    render(panel);
    const toggle = screen.getByRole('button', { name: 'Show as table' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Won by month' });
    expect(screen.getByRole('rowheader', { name: 'October' })).toBeInTheDocument();
    expect(table).toHaveTextContent('$96,500');
    await user.click(toggle);
    expect(screen.getByTestId('chart')).toBeInTheDocument();
  });
});
