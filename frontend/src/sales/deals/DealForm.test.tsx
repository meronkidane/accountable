import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithApp } from '../../test/render';
import { http, HttpResponse, server } from '../../test/server';
import { DealForm } from './DealForm';

const TODAY = '2026-12-03';

function setup(props: Partial<React.ComponentProps<typeof DealForm>> = {}) {
  const onSaved = vi.fn();
  const user = userEvent.setup();
  renderWithApp(<DealForm today={TODAY} onSaved={onSaved} onCancel={() => {}} {...props} />);
  return { user, onSaved };
}

const contactInput = () => screen.getByRole('combobox', { name: /Main contact/ });
const orgInput = () => screen.getByRole('combobox', { name: /Organization/ });

async function chooseOrganization(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(orgInput());
  await user.clear(orgInput());
  await user.type(orgInput(), name.slice(0, 5));
  await user.click(await screen.findByRole('option', { name: new RegExp(name) }));
}

async function chooseStage(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('button', { name: /Stage/ }));
  await user.click(await screen.findByRole('option', { name }));
}

describe('the deal form (DEAL-3)', () => {
  it('main contact is unavailable until an organization is chosen, then lists only its contacts', async () => {
    const { user } = setup();
    expect(contactInput()).toBeDisabled();
    await chooseOrganization(user, 'Northfield Freight');
    await waitFor(() => expect(contactInput()).toBeEnabled());
    await user.click(contactInput());
    const list = await screen.findByRole('listbox');
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['Dana Whitfield', 'Omar Hale']);
  });

  it('clears the main contact when the organization changes', async () => {
    const { user } = setup();
    await chooseOrganization(user, 'Northfield Freight');
    await waitFor(() => expect(contactInput()).toBeEnabled());
    await user.click(contactInput());
    await user.click(await screen.findByRole('option', { name: 'Dana Whitfield' }));
    expect(contactInput()).toHaveValue('Dana Whitfield');
    await chooseOrganization(user, 'Harbor Dental');
    await waitFor(() => expect(contactInput()).toHaveValue(''));
  });

  it('choosing a stage fills in its probability, locked for Won and Lost', async () => {
    const { user } = setup();
    const probability = () => screen.getByRole('textbox', { name: /Probability/ });
    expect(probability()).toHaveValue('10%');
    await chooseStage(user, 'Proposal');
    expect(probability()).toHaveValue('50%');
    expect(probability()).toBeEnabled();
    await chooseStage(user, 'Won');
    expect(probability()).toHaveValue('100%');
    expect(probability()).toBeDisabled();
  });

  it('the lost reason appears only for Lost, and is required', async () => {
    const { user } = setup({ organization: { id: 1, name: 'Northfield Freight' }, contact: { id: 10, name: 'Dana Whitfield' } });
    expect(screen.queryByRole('radiogroup', { name: /Why was it lost/ })).not.toBeInTheDocument();
    await chooseStage(user, 'Lost');
    expect(screen.getByRole('radiogroup', { name: /Why was it lost/ })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'X');
    await user.type(screen.getByRole('textbox', { name: /^Value/ }), '500');
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByText('Choose why the deal was lost.')).toBeInTheDocument();
  });

  it("the close date's label and default follow the stage", async () => {
    const { user } = setup();
    expect(screen.getByLabelText(/Expected close date/)).toHaveValue('2027-01-02');
    await chooseStage(user, 'Won');
    expect(screen.getByLabelText(/^Close date/)).toHaveValue(TODAY);
  });

  it('moving a won deal to Lost makes today its close date (STAGE-4)', async () => {
    const { user } = setup({
      dealId: 5,
      organization: { id: 1, name: 'Northfield Freight' },
      contact: { id: 10, name: 'Dana Whitfield' },
      initial: { name: 'Renewal', stage: 'won', value: 12500, probability: 100, close_date: '2026-11-02' },
    });
    expect(screen.getByLabelText(/^Close date/)).toHaveValue('2026-11-02');
    await chooseStage(user, 'Lost');
    expect(screen.getByLabelText(/^Close date/)).toHaveValue(TODAY);
  });

  it('an organization with no contacts says so and links to its page', async () => {
    const { user } = setup();
    await chooseOrganization(user, 'Empty Co');
    const link = await screen.findByRole('link', { name: /Add a contact on Empty Co's page/ });
    expect(link).toHaveAttribute('href', '/organizations/3');
  });

  it("shows the server's words under the field", async () => {
    server.use(
      http.post('*/api/deals', () =>
        HttpResponse.json(
          { detail: 'Choose a main contact from Northfield Freight.', errors: { contact_id: 'Choose a main contact from Northfield Freight.' } },
          { status: 422 },
        ),
      ),
    );
    const { user, onSaved } = setup({ organization: { id: 1, name: 'Northfield Freight' }, contact: { id: 10, name: 'Dana Whitfield' } });
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Renewal');
    await user.type(screen.getByRole('textbox', { name: /^Value/ }), '12500');
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByText('Choose a main contact from Northfield Freight.')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
