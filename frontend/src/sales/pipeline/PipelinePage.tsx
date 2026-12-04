import { PageHeader } from '../../app/PageHeader';
import { count, money } from '../../lib/format';
import { Loading } from '../../ui/Skeleton';
import { usePipeline } from './api';
import { Board } from './PipelineBoard';

export default function PipelinePage() {
  const pipeline = usePipeline();
  const d = pipeline.data;
  return (
    <>
      <PageHeader
        title="Pipeline"
        actions={
          d && (
            <dl className="flex flex-wrap items-end gap-x-10 gap-y-2" aria-label="Open totals">
              <div>
                <dt className="text-small font-medium text-ink-muted">Open pipeline</dt>
                <dd className="num text-total font-semibold tracking-[-0.02em]">{money(d.open_value)}</dd>
              </div>
              <div>
                <dt className="text-small font-medium text-ink-muted">Expected revenue</dt>
                <dd className="num text-total font-semibold tracking-[-0.02em]">{money(d.open_expected)}</dd>
              </div>
              <div>
                <dt className="text-small font-medium text-ink-muted">Open deals</dt>
                <dd className="num text-total font-semibold tracking-[-0.02em]">{count(d.open_count)}</dd>
              </div>
            </dl>
          )
        }
      />
      {d ? <Board data={d} /> : <Loading label="Loading the pipeline" lines={8} />}
    </>
  );
}
