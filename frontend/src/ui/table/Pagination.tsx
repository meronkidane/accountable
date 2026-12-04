import { ChevronLeft, ChevronRight } from 'lucide-react';
import { count } from '../../lib/format';
import { Button } from '../Button';

export function Pagination({
  page,
  pageSize,
  total,
  noun,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <nav aria-label={`Pages of ${noun}`} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-list text-ink-muted">
        Showing <span className="num">{count(first)}</span>–<span className="num">{count(last)}</span> of{' '}
        <span className="num">{count(total)}</span>
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" isDisabled={page <= 1} onPress={() => onPage(page - 1)}>
            <ChevronLeft aria-hidden size={16} strokeWidth={1.75} />
            Previous
          </Button>
          <span className="text-list text-ink-muted">
            Page <span className="num">{page}</span> of <span className="num">{pages}</span>
          </span>
          <Button size="sm" variant="secondary" isDisabled={page >= pages} onPress={() => onPage(page + 1)}>
            Next
            <ChevronRight aria-hidden size={16} strokeWidth={1.75} />
          </Button>
        </div>
      )}
    </nav>
  );
}
