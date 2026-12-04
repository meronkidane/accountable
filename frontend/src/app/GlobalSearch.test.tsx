import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { renderWithApp } from '../test/render';
import { http, HttpResponse, server } from '../test/server';
import { GlobalSearch } from './GlobalSearch';

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

const results = {
  q: 'north',
  organizations: { items: [{ id: 1, name: 'Northfield Freight', detail: 'Logistics' }], total: 1 },
  contacts: {
    items: [1, 2, 3, 4, 5].map((i) => ({ id: i, name: `Person ${i}`, detail: 'Northfield Freight' })),
    total: 23,
  },
  deals: { items: [{ id: 7, name: 'Northfield renewal', stage: 'proposal', value: 12500, detail: 'Northfield Freight' }], total: 1 },
};

describe('search everywhere (SRCH)', () => {
  beforeEach(() => {
    server.use(
      http.get('*/api/search', ({ request }) => {
        const q = new URL(request.url).searchParams.get('q');
        if (q === 'zyx') {
          const none = { items: [], total: 0 };
          return HttpResponse.json({ q, organizations: none, contacts: none, deals: none });
        }
        return HttpResponse.json({ ...results, q });
      }),
    );
  });

  it('Ctrl+K focuses the search', async () => {
    const user = userEvent.setup();
    renderWithApp(<GlobalSearch />);
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('combobox', { name: /Search/ })).toHaveFocus();
  });

  it('groups results with details, and Show all', async () => {
    const user = userEvent.setup();
    renderWithApp(<GlobalSearch />);
    await user.type(screen.getByRole('combobox'), 'north');
    expect(await screen.findByRole('group', { name: 'Contacts' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Organizations' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Northfield renewal.*Proposal · \$12,500/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Show all 23 contacts' })).toBeInTheDocument();
  });

  it('arrow keys and Enter open a result', async () => {
    const user = userEvent.setup();
    renderWithApp(
      <>
        <GlobalSearch />
        <Where />
      </>,
    );
    const box = screen.getByRole('combobox');
    await user.type(box, 'north');
    await screen.findByRole('group', { name: 'Contacts' });
    expect(box).toHaveAttribute('aria-activedescendant');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Person 2');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/contacts/2'));
  });

  it('Show all opens the table with the search filled in', async () => {
    const user = userEvent.setup();
    renderWithApp(
      <>
        <GlobalSearch />
        <Where />
      </>,
    );
    await user.type(screen.getByRole('combobox'), 'north');
    await user.click(await screen.findByRole('option', { name: 'Show all 23 contacts' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/contacts?q=north'));
  });

  it('says when nothing matches', async () => {
    const user = userEvent.setup();
    renderWithApp(<GlobalSearch />);
    await user.type(screen.getByRole('combobox'), 'zyx');
    expect(await screen.findByText('Nothing matches "zyx".')).toBeInTheDocument();
  });
});
