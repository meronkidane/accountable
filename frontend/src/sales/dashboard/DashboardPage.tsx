// The landing page: headline figures, follow-ups beside the charts, and recent activity (2.4, section 4).
import { PageHeader } from '../../app/PageHeader';
import { errorMessage } from '../../lib/api/client';
import { longDay } from '../../lib/format';
import { Panel } from '../../ui/Panel';
import { Loading } from '../../ui/Skeleton';
import { useDashboard } from './api';
import { FollowUps } from './FollowUps';
import { Funnel } from './Funnel';
import { HeadlineTiles } from './HeadlineTiles';
import { RecentActivity } from './RecentActivity';
import { StageBars } from './StageBars';
import { WonByMonth } from './WonByMonth';

function Placeholder({ title }: { title: string }) {
  return (
    <Panel title={title} titleId={`loading-${title}`}>
      <Loading label={`Loading ${title.toLowerCase()}`} lines={5} />
    </Panel>
  );
}

export default function DashboardPage() {
  const { data, isError, error } = useDashboard();
  return (
    <>
      <PageHeader title="Dashboard" accent={data ? longDay(`${data.today}T12:00:00`) : undefined} />
      {isError && (
        <p role="alert" className="mb-4 rounded-panel bg-surface p-4 text-list">
          The dashboard couldn't be loaded. {errorMessage(error)}
        </p>
      )}
      <HeadlineTiles data={data} />
      <div className="mt-5 grid items-start gap-5 wide:grid-cols-12">
        <div className="min-w-0 wide:col-span-5">
          <FollowUps />
        </div>
        <div className="grid min-w-0 gap-5 wide:col-span-7">
          {data ? (
            <>
              <WonByMonth months={data.months} />
              <StageBars rows={data.by_stage} open={data.open} />
              <Funnel steps={data.funnel} />
            </>
          ) : (
            <>
              <Placeholder title="Won by month" />
              <Placeholder title="Open pipeline by stage" />
              <Placeholder title="Sales funnel" />
            </>
          )}
        </div>
      </div>
      <div className="mt-5">{data ? <RecentActivity entries={data.recent} /> : <Placeholder title="Recent activity" />}</div>
    </>
  );
}
