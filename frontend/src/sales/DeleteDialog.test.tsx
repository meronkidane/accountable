import { screen } from '@testing-library/react';
import { renderWithApp } from '../test/render';
import { http, HttpResponse, server } from '../test/server';
import { DeleteDialog } from './DeleteDialog';

const open = (kind: 'organization' | 'contact' | 'deal', name: string) =>
  renderWithApp(<DeleteDialog kind={kind} id={1} name={name} isOpen onClose={() => {}} onDeleted={() => {}} />);

describe('the delete dialog (DEL-1 to DEL-3)', () => {
  it('says what happens to linked records, and that it cannot be undone', async () => {
    server.use(
      http.get('*/api/contacts/1/delete-check', () =>
        HttpResponse.json({ can_delete: true, name: 'Dana', activities: 4, stage_changes: 0, blockers: [] }),
      ),
    );
    open('contact', 'Dana');
    expect(await screen.findByText('Their 4 activities will be deleted too.')).toBeInTheDocument();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeInTheDocument();
  });

  it("names a deal's activities and stage changes", async () => {
    server.use(
      http.get('*/api/deals/1/delete-check', () =>
        HttpResponse.json({ can_delete: true, name: 'Renewal', activities: 4, stage_changes: 1, blockers: [] }),
      ),
    );
    open('deal', 'Renewal');
    expect(await screen.findByText('Its 4 activities and 1 stage change will be deleted too.')).toBeInTheDocument();
  });

  it('a blocked delete lists the linked records', async () => {
    server.use(
      http.get('*/api/organizations/1/delete-check', () =>
        HttpResponse.json({
          can_delete: false,
          name: 'Northfield',
          activities: 0,
          stage_changes: 0,
          blockers: [
            { kind: 'contact', id: 10, name: 'Dana Whitfield' },
            { kind: 'deal', id: 7, name: 'Northfield renewal' },
          ],
        }),
      ),
    );
    open('organization', 'Northfield');
    expect(await screen.findByRole('heading', { name: "Northfield can't be deleted yet" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dana Whitfield' })).toHaveAttribute('href', '/contacts/10');
    expect(screen.getByRole('link', { name: 'Northfield renewal' })).toHaveAttribute('href', '/deals/7');
    expect(screen.queryByRole('button', { name: 'Delete organization' })).not.toBeInTheDocument();
  });
});
