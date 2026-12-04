import { useNavigate, useParams, Link } from 'react-router';
import { PageHeader } from '../../app/PageHeader';
import { date, money, percent } from '../../lib/format';
import { Panel } from '../../ui/Panel';
import { LateBadge, StageBadge } from '../badges';
import { useForms } from '../forms';
import { Details, RecordActions, RecordState } from '../RecordBits';
import { LOST_REASON, STAGE } from '../stages';
import { Timeline } from '../timeline/Timeline';
import { useDeal } from './api';

export default function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const forms = useForms();
  const navigate = useNavigate();
  const back = { to: '/deals', label: 'Deals' };
  if (!deal.data) return <RecordState error={deal.error} back={back} noun="Deal" />;
  const d = deal.data;
  const closed = !STAGE[d.stage].open;
  return (
    <>
      <PageHeader
        title={d.name}
        back={back}
        badges={
          <>
            <StageBadge stage={d.stage} />
            {d.is_late && <LateBadge />}
          </>
        }
        actions={
          <RecordActions
            noun="deal"
            onEdit={() => forms.editDeal(d)}
            onDelete={() => forms.remove('deal', d.id, d.name, () => navigate('/deals'))}
          />
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Details" titleId="deal-details">
          <Details
            items={[
              ['Stage', <StageBadge key="s" stage={d.stage} />],
              ['Value', <span key="v" className="num">{money(d.value)}</span>],
              ['Probability of close', <span key="p" className="num">{percent(d.probability)}</span>],
              ['Expected revenue', <span key="e" className="num">{money(d.expected_revenue)}</span>],
              [
                closed ? 'Closed on' : 'Expected close date',
                <span key="c" className="inline-flex flex-wrap items-center gap-2">
                  <span className="num">{date(d.close_date)}</span>
                  {d.is_late && <LateBadge />}
                </span>,
              ],
              ...(d.stage === 'lost' && d.lost_reason ? ([['Lost reason', LOST_REASON[d.lost_reason]]] as [string, string][]) : []),
              [
                'Organization',
                <Link key="o" to={`/organizations/${d.organization.id}`} className="font-medium text-cerulean-text underline">
                  {d.organization.name}
                </Link>,
              ],
              [
                'Main contact',
                <Link key="m" to={`/contacts/${d.contact.id}`} className="font-medium text-cerulean-text underline">
                  {d.contact.name}
                </Link>,
              ],
            ]}
          />
        </Panel>
        <Timeline kind="deal" id={d.id} />
      </div>
    </>
  );
}
