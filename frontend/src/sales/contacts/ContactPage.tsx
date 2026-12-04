import { Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { date, money } from '../../lib/format';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { LateBadge, StageBadge, StatusBadge } from '../badges';
import { useForms } from '../forms';
import { Details, RecordActions, RecordState } from '../RecordBits';
import { Timeline } from '../timeline/Timeline';
import { useContact } from './api';

export default function ContactPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const forms = useForms();
  const navigate = useNavigate();
  const back = { to: '/contacts', label: 'Contacts' };
  if (!contact.data) return <RecordState error={contact.error} back={back} noun="Contact" />;
  const c = contact.data;
  return (
    <>
      <PageHeader
        title={c.name}
        back={back}
        badges={<StatusBadge status={c.status} />}
        actions={
          <RecordActions
            noun="contact"
            onEdit={() => forms.editContact(c)}
            onDelete={() => forms.remove('contact', c.id, c.name, () => navigate('/contacts'))}
          />
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Details" titleId="contact-details">
            <Details
              items={[
                ['Status', <StatusBadge key="s" status={c.status} />],
                [
                  'Organization',
                  <Link key="o" to={`/organizations/${c.organization.id}`} className="font-medium text-cerulean-text underline">
                    {c.organization.name}
                  </Link>,
                ],
                ['Job title', c.job_title],
                [
                  'Email',
                  c.email ? (
                    <a key="e" href={`mailto:${c.email}`} className="text-cerulean-text underline">
                      {c.email}
                    </a>
                  ) : null,
                ],
                [
                  'Phone',
                  c.phone ? (
                    <a key="p" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="num text-cerulean-text underline">
                      {c.phone}
                    </a>
                  ) : null,
                ],
              ]}
            />
          </Panel>
          <Panel
            title="Deals"
            titleId="contact-deals"
            subtitle={`Where ${c.name} is the main contact`}
            actions={
              <Button
                size="sm"
                variant="secondary"
                onPress={() => forms.newDeal({ organization: c.organization, contact: { id: c.id, name: c.name } }, { link: false })}
              >
                <Plus aria-hidden size={16} strokeWidth={2} />
                New deal
              </Button>
            }
          >
            {c.deals.length === 0 ? (
              <p className="text-ink-muted">No deals yet.</p>
            ) : (
              <ul>
                {c.deals.map((d) => (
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
        <Timeline kind="contact" id={c.id} />
      </div>
    </>
  );
}
