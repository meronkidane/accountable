import { ExternalLink, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { count, date, money } from '../../lib/format';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { LateBadge, StageBadge, StatusBadge } from '../badges';
import { useForms } from '../forms';
import { Details, RecordActions, RecordState } from '../RecordBits';
import { useOrganization } from './api';

export default function OrganizationPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const forms = useForms();
  const navigate = useNavigate();
  const back = { to: '/organizations', label: 'Organizations' };
  if (!organization.data) return <RecordState error={organization.error} back={back} noun="Organization" />;
  const o = organization.data;
  const ref = { id: o.id, name: o.name };
  return (
    <>
      <PageHeader
        title={o.name}
        back={back}
        actions={
          <RecordActions
            noun="organization"
            onEdit={() => forms.editOrganization(o.id)}
            onDelete={() => forms.remove('organization', o.id, o.name, () => navigate('/organizations'))}
          />
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-panel bg-coral px-6 py-5">
              <dt className="font-semibold">Open pipeline</dt>
              <dd className="num mt-3 text-total font-semibold">{money(o.open_value)}</dd>
              <dd className="text-list">
                <span className="num">{count(o.open_deals)}</span> open {o.open_deals === 1 ? 'deal' : 'deals'}
              </dd>
            </div>
            <div className="rounded-panel bg-green px-6 py-5">
              <dt className="font-semibold">Revenue won to date</dt>
              <dd className="num mt-3 text-total font-semibold">{money(o.won_value)}</dd>
            </div>
          </dl>
          <Panel title="Details" titleId="org-details">
            <Details
              items={[
                ['Industry', o.industry],
                [
                  'Website',
                  o.website ? (
                    <a
                      key="w"
                      href={o.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cerulean-text underline"
                    >
                      {o.website.replace(/^https?:\/\//, '')}
                      <ExternalLink aria-hidden size={14} strokeWidth={1.75} />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : null,
                ],
              ]}
            />
            <div className="mt-4">
              <h3 className="text-small font-medium text-ink-muted">Notes</h3>
              <p className="mt-0.5 whitespace-pre-line">{o.notes || <span className="text-ink-muted">No notes.</span>}</p>
            </div>
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Contacts"
            titleId="org-contacts"
            actions={
              <Button size="sm" variant="secondary" onPress={() => forms.newContact({ organization: ref }, { link: false })}>
                <Plus aria-hidden size={16} strokeWidth={2} />
                Add contact
              </Button>
            }
          >
            {o.contacts.length === 0 ? (
              <p className="text-ink-muted">No contacts yet.</p>
            ) : (
              <ul>
                {o.contacts.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 [&+&]:border-t [&+&]:border-line">
                    <span className="min-w-0 flex-1">
                      <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline">
                        {c.name}
                      </Link>
                      {c.job_title && <span className="ml-2 text-small text-ink-muted">{c.job_title}</span>}
                    </span>
                    <StatusBadge status={c.status} />
                    {c.email && <span className="text-small text-ink-muted">{c.email}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            title="Deals"
            titleId="org-deals"
            actions={
              <Button size="sm" variant="secondary" onPress={() => forms.newDeal({ organization: ref }, { link: false })}>
                <Plus aria-hidden size={16} strokeWidth={2} />
                Add deal
              </Button>
            }
          >
            {o.deals.length === 0 ? (
              <p className="text-ink-muted">No deals yet.</p>
            ) : (
              <ul>
                {o.deals.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 [&+&]:border-t [&+&]:border-line">
                    <Link to={`/deals/${d.id}`} className="min-w-0 flex-1 font-semibold hover:underline">
                      {d.name}
                    </Link>
                    <StageBadge stage={d.stage} />
                    <span className="num">{money(d.value)}</span>
                    <span className="num text-small text-ink-muted">{date(d.close_date)}</span>
                    {d.is_late && <LateBadge />}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
