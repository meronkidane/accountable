import { format, parseISO, subMonths } from "date-fns";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";

import { Chip } from "../../components/Chip";
import { LoadFailed } from "../../components/LoadFailed";
import { PageHeader } from "../../components/PageHeader";
import { formatDateTime, formatShortDate } from "../../lib/dates";
import { money } from "../../lib/money";
import { plural } from "../../lib/words";
import { DealsWonChart } from "../charts/DealsWonChart";
import { PipelineBand } from "../charts/PipelineBand";
import { RevenueChart } from "../charts/RevenueChart";
import { SalesFunnel } from "../charts/SalesFunnel";
import { useDashboard, useTickFollowUp, type Dashboard as Figures, type FollowUp } from "../queries";
import { EntryIcon, aboutPath } from "../Timeline";

const WON_DEALS = "/deals?stage=won&sort=close_date&dir=desc";

function summaryLine({ overdue_follow_ups, late_deals }: Figures) {
  const followUps = overdue_follow_ups === 0 ? "No follow-ups" : plural(overdue_follow_ups, "follow-up");
  const deals = late_deals === 0 ? "no deals" : plural(late_deals, "deal");
  return `${followUps} overdue and ${deals} running late.`;
}

function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-muted">{children}</div>;
}

/**
 * A headline figure. In the compact layout it's a row: the label on the left, the figure on
 * the right and what's beside it under the figure.
 */
function Stat({
  to,
  label,
  value,
  context,
  className = "",
}: {
  to: string;
  label: string;
  value: string;
  context: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={`grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 rounded-control px-1.5 max-md:py-2 md:block ${className}`}
    >
      <span className="block text-[13px] leading-[18px] font-semibold">{label}</span>
      <span className="num block text-right text-[24px] leading-[30px] font-medium tracking-[-0.02em] md:text-left">
        {value}
      </span>
      <span className="col-start-2 block text-right text-[13px] leading-[18px] text-muted md:text-left">{context}</span>
    </Link>
  );
}

/**
 * The revenue figure over its chart. In the compact layout they part: the figure leads the
 * page in a panel of its own, and the chart has its own titled panel further down.
 */
function Hero({ data, month, lastMonth }: { data: Figures; month: string; lastMonth: string }) {
  const anyWins = data.months.some((item) => item.revenue > 0);
  return (
    <section
      aria-label="Revenue won"
      className="relative min-h-0 max-md:contents md:rounded-panel md:bg-panel md:col-span-2 md:h-[320px] md:overflow-hidden lg:col-span-1 lg:h-auto"
    >
      <div className="flex min-h-0 flex-col max-md:order-4 max-md:overflow-hidden max-md:rounded-panel max-md:bg-panel max-md:pt-4 md:h-full">
        <h2 className="px-4 pb-1 md:hidden">Revenue won, last 12 months</h2>
        {/* The chart fills whatever holds it. */}
        <div className="relative flex min-h-0 flex-col max-md:h-[200px] md:h-full">
          {anyWins ? (
            <RevenueChart months={data.months} />
          ) : (
            <div className="flex h-full flex-col justify-end">
              <ChartEmpty>Revenue will show here once you've won a deal.</ChartEmpty>
            </div>
          )}
        </div>
      </div>
      <Link
        to={WON_DEALS}
        className="block rounded-card bg-panel py-2 pr-3 pl-2 max-md:order-1 max-md:px-4 max-md:py-3.5 md:absolute md:top-2 md:left-3"
      >
        <span className="block text-[14px] leading-5 font-semibold">Revenue won in {month}</span>
        <span
          className="num block text-[40px] leading-[48px] font-medium tracking-[-0.03em] md:text-[52px] md:leading-[60px]"
          data-testid="revenue-this-month"
        >
          {money(data.revenue_this_month)}
        </span>
        <span className="block text-[13px] leading-[18px] text-muted" data-testid="revenue-last-month">
          {lastMonth} {money(data.revenue_last_month)}
        </span>
      </Link>
    </section>
  );
}

/**
 * Open pipeline, expected revenue and the pipeline band. In the compact layout the two figures
 * join this month's deals won as rows in one panel near the top, and the band has its own
 * panel under the revenue chart.
 */
function Strip({ data, month }: { data: Figures; month: string }) {
  return (
    <section
      aria-label="Open pipeline"
      className="max-md:contents md:rounded-panel md:bg-panel md:col-span-2 md:grid md:grid-cols-[182px_170px_minmax(0,1fr)] md:items-center md:gap-2 md:p-3 lg:col-span-1"
    >
      <div className="flex flex-col max-md:order-2 max-md:divide-y max-md:divide-grid max-md:rounded-panel max-md:bg-panel max-md:px-2.5 max-md:py-1.5 md:contents">
        <Stat
          to={WON_DEALS}
          label={`Deals won in ${month}`}
          value={String(data.deals_won_this_month)}
          context={`${data.deals_won_last_month} last month`}
          className="md:hidden"
        />
        <Stat
          to="/pipeline"
          label="Open pipeline"
          value={money(data.open_pipeline)}
          context={`${plural(data.open_deals, "open deal")}`}
        />
        <Stat
          to="/pipeline"
          label="Expected revenue"
          value={money(data.expected_revenue)}
          context={`${data.expected_share}% of open pipeline`}
        />
      </div>
      {/* Beside the figures from 1280px. Below that it doesn't fit there, so it runs under them. */}
      <div className="min-w-0 max-md:order-5 max-md:rounded-panel max-md:bg-panel max-md:p-3 md:col-span-3 xl:col-span-1">
        <PipelineBand stages={data.band} />
      </div>
    </section>
  );
}

function DealsWon({ data, month, lastMonth }: { data: Figures; month: string; lastMonth: string }) {
  const anyWins = data.months.some((item) => item.deals > 0);
  return (
    <section
      aria-label="Deals won"
      className="panel flex min-h-0 flex-col px-4 py-4 max-md:order-6 max-md:h-[260px] md:order-1 md:h-[300px] lg:order-none md:px-[18px] lg:h-auto"
    >
      <div className="flex items-baseline gap-3">
        <h2>
          <Link to={WON_DEALS} className="rounded">
            Deals won in {month}
          </Link>
        </h2>
        <span className="num text-[24px] leading-[30px] font-medium" data-testid="deals-this-month">
          {data.deals_won_this_month}
        </span>
        <span className="ml-auto text-[13px] whitespace-nowrap text-muted" data-testid="deals-last-month">
          {lastMonth} {data.deals_won_last_month}
        </span>
      </div>
      {anyWins ? <DealsWonChart months={data.months} /> : <ChartEmpty>Wins will show here month by month.</ChartEmpty>}
    </section>
  );
}

function Funnel({ data }: { data: Figures }) {
  return (
    <section
      aria-label="Sales funnel"
      className="panel flex min-h-0 flex-col px-4 py-4 max-md:order-7 max-md:h-[300px] md:order-1 md:h-[300px] lg:order-none md:px-[18px] lg:h-auto"
    >
      {/* Under 1280px the panel is too narrow for the heading and the whole line beside it. */}
      <div className="flex items-baseline justify-between gap-3 max-xl:flex-col max-xl:gap-0.5">
        <h2 className="flex-none">Sales funnel</h2>
        <span className="text-[13px] text-muted xl:truncate">
          Value reaching each stage, and the share carried forward
        </span>
      </div>
      {data.funnel[0].value > 0 ? (
        <SalesFunnel stages={data.funnel} />
      ) : (
        <ChartEmpty>Deals will show here once you've added some.</ChartEmpty>
      )}
    </section>
  );
}

function FollowUpRow({ item, today, beyondFirst }: { item: FollowUp; today: string; beyondFirst: boolean }) {
  const tick = useTickFollowUp();
  return (
    <li
      className={`flex items-center gap-2.5 py-1.5 touch:min-h-12 ${beyondFirst ? "max-md:hidden" : ""}`}
      data-testid="follow-up"
    >
      {/* The label gives the tick a 44px tap area on a touch screen. */}
      <label className="flex flex-none items-center justify-center touch:-m-[13px] touch:size-11">
        <input
          type="checkbox"
          className="tick"
          aria-label={`Mark ${item.description} done`}
          onChange={() => tick.mutate({ id: item.id, done: true })}
        />
      </label>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{item.description}</div>
        <div className="flex text-[13px] leading-[18px] text-muted">
          <Link to={aboutPath(item.about)} className="link min-w-0 truncate tap-line">
            {item.about.name}
          </Link>
        </div>
      </div>
      {item.overdue && <Chip tone="alert">Overdue</Chip>}
      <span className="num text-[12px] whitespace-nowrap text-muted">
        {item.follow_up_date === today ? "Today" : formatShortDate(item.follow_up_date)}
      </span>
    </li>
  );
}

/** How many follow-ups the compact layout shows before "Show all". */
export const FIRST_FOLLOW_UPS = 5;

function FollowUps({ data }: { data: Figures }) {
  const { overdue, upcoming, items } = data.follow_ups;
  // Only the compact layout hides any, so turning the device to a wider layout shows them all anyway.
  const [showingAll, setShowingAll] = useState(false);
  const hidden = items.length - FIRST_FOLLOW_UPS;
  return (
    <section
      aria-label="Follow-ups"
      className="panel flex min-h-0 flex-col px-4 py-4 max-md:order-3 md:h-[360px] md:px-[18px] lg:h-auto"
    >
      <div className="flex items-baseline justify-between">
        <h2>Follow-ups</h2>
        <span className="text-[13px] text-muted" data-testid="follow-up-counts">
          {overdue} overdue, {upcoming} upcoming
        </span>
      </div>
      {items.length === 0 ? (
        <ChartEmpty>No follow-ups due.</ChartEmpty>
      ) : (
        <ul className="mt-1.5 -mr-2 min-h-0 flex-1 pr-2 [scrollbar-color:var(--color-quiet-line)_transparent] [scrollbar-width:thin] md:overflow-y-auto">
          {items.map((item, index) => (
            <FollowUpRow
              key={item.id}
              item={item}
              today={data.today}
              beyondFirst={!showingAll && index >= FIRST_FOLLOW_UPS}
            />
          ))}
        </ul>
      )}
      {hidden > 0 && !showingAll && (
        <button type="button" className="btn btn-secondary mt-2 w-full md:hidden" onClick={() => setShowingAll(true)}>
          Show all {items.length} follow-ups
        </button>
      )}
    </section>
  );
}

function RecentActivity({ data }: { data: Figures }) {
  return (
    <section
      aria-label="Recent activity"
      className="panel flex min-h-0 flex-col px-4 py-4 max-md:order-8 md:h-[360px] md:px-[18px] lg:h-auto"
    >
      <h2>Recent activity</h2>
      {data.recent.length === 0 ? (
        <ChartEmpty>Nothing has happened yet.</ChartEmpty>
      ) : (
        <ul className="mt-1.5 -mr-2 min-h-0 flex-1 pr-2 [scrollbar-color:var(--color-quiet-line)_transparent] [scrollbar-width:thin] md:overflow-y-auto">
          {data.recent.map((entry) => (
            <li
              key={`${entry.kind}-${entry.id}`}
              className="flex items-center gap-2.5 py-1.5"
              data-testid="recent-entry"
            >
              <EntryIcon entry={entry} />
              <div className="min-w-0 flex-1">
                <div className="truncate">{entry.description}</div>
                <div className="flex justify-between gap-2.5 text-[13px] leading-[18px] text-muted">
                  <Link to={aboutPath(entry.about)} className="link min-w-0 truncate tap-line">
                    {entry.about.name}
                  </Link>
                  <span className="num text-[12px] whitespace-nowrap">{formatDateTime(entry.at)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Dashboard() {
  const dashboard = useDashboard();
  const data = dashboard.data;
  const today = data ? parseISO(data.today) : new Date();
  const month = format(today, "MMMM");
  const lastMonth = format(subMonths(today, 1), "MMMM");

  return (
    // Wide: fits the window, with Follow-ups and Recent activity scrolling by themselves. Compact
    // and medium: the page scrolls.
    <div className="flex flex-col lg:h-[calc(100vh-68px)] lg:min-h-[692px]">
      <PageHeader title="Dashboard" baseline>
        {data && (
          <p
            className="font-serif text-[20px] leading-7 max-md:basis-full md:text-[22px] md:leading-[30px]"
            data-testid="summary"
          >
            {summaryLine(data)}
          </p>
        )}
      </PageHeader>
      <LoadFailed onPage keeping={data !== undefined} error={dashboard.error} onRetry={() => dashboard.refetch()} />
      {data && (
        // One set of panels for every layout, placed by CSS so a turn redraws nothing. Compact: one
        // column in H10's order. Medium: two columns, with the revenue chart and the strip across
        // both. Wide: today's two columns, the right one 320px until 1280px and 396px from there.
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4 md:grid md:grid-cols-2 md:px-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_396px]">
          <div className="contents lg:grid lg:min-h-0 lg:min-w-0 lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-[minmax(0,1.12fr)_auto_minmax(0,1fr)] lg:gap-3">
            <Hero data={data} month={month} lastMonth={lastMonth} />
            <Strip data={data} month={month} />
            <div className="contents lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,0.76fr)_minmax(0,1.24fr)] lg:gap-3">
              <DealsWon data={data} month={month} lastMonth={lastMonth} />
              <Funnel data={data} />
            </div>
          </div>
          <div className="contents lg:grid lg:min-h-0 lg:min-w-0 lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-3">
            <FollowUps data={data} />
            <RecentActivity data={data} />
          </div>
        </div>
      )}
    </div>
  );
}
