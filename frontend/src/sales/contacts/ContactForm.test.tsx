import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithApp } from '../../test/render';
import { http, HttpResponse, server } from '../../test/server';
import { ContactForm } from './ContactForm';

describe('the contact form', () => {
  it('is a lead by default', () => {
    renderWithApp(<ContactForm onSaved={() => {}} onCancel={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Lead' })).toBeChecked();
  });

  it('required fields say so, and errors are in words', async () => {
    const user = userEvent.setup();
    renderWithApp(<ContactForm onSaved={() => {}} onCancel={() => {}} />);
    expect(screen.getByText('Name').parentElement).toHaveTextContent('Name (required)');
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveFocus();
  });

  it("shows the server's CON-5 message, listing the deals", async () => {
    server.use(
      http.patch('*/api/contacts/10', () =>
        HttpResponse.json(
          {
            detail: "Dana Whitfield's organization can't change while they're the main contact on these deals. Give each deal another main contact first.",
            blockers: [{ kind: 'deal', id: 7, name: 'Northfield renewal' }],
          },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    const contact = {
      id: 10,
      name: 'Dana Whitfield',
      status: 'lead' as const,
      organization: { id: 1, name: 'Northfield Freight' },
      job_title: null,
      email: null,
      phone: null,
    };
    renderWithApp(<ContactForm contact={contact} onSaved={() => {}} onCancel={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("organization can't change");
    expect(screen.getByRole('link', { name: 'Northfield renewal' })).toHaveAttribute('href', '/deals/7');
  });
});
