import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { count, money } from '../../lib/format';
import { Button, IconButton } from '../../ui/Button';
import { Dot } from '../../ui/Badge';
import { STAGE, type StageKey } from '../stages';
import type { CardData } from './api';
import type { ColumnTotals } from './board';

export const columnId = (stage: StageKey) => `column:${stage}`;

export function Column({
  stage,
  cards,
  totals,
  highlighted,
  onAdd,
  hidden = 0,
  onShowMore,
  children,
}: {
  stage: StageKey;
  cards: CardData[];
  totals: ColumnTotals;
  highlighted: boolean;
  onAdd: () => void;
  /** Cards past the first 100 that aren't shown yet (3.9) */
  hidden?: number;
  onShowMore?: () => void;
  children: ReactNode;
}) {
  const s = STAGE[stage];
  const { setNodeRef } = useDroppable({ id: columnId(stage), data: { stage, column: true } });
  const headingId = `column-${stage}`;
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col">
      <header className="mb-3 rounded-control px-3.5 pt-3 pb-3 pr-2.5" style={{ background: s.tint }}>
        <div className="flex items-center gap-2">
          <Dot color={s.mark} />
          <h2 id={headingId} className="text-list font-semibold">
            {s.name}
          </h2>
          <span className="num text-small font-medium">
            {count(totals.count)}
            <span className="sr-only"> {totals.count === 1 ? 'deal' : 'deals'}</span>
          </span>
          <IconButton label={`Add deal to ${s.name}`} onPress={onAdd} className="ml-auto -my-1 hover:bg-white/60">
            <Plus aria-hidden size={16} strokeWidth={2} />
          </IconButton>
        </div>
        <p className="num mt-1.5 text-card-value font-semibold">{money(totals.value)}</p>
        <p className="text-small">
          {totals.expected !== null ? (
            <>
              Expected <span className="num">{money(totals.expected)}</span>
            </>
          ) : (
            'Last 30 days'
          )}
        </p>
      </header>
      <SortableContext id={stage} items={cards.slice(0, cards.length - hidden).map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <ol
          ref={setNodeRef}
          aria-label={`${s.name} deals`}
          className={`flex min-h-24 flex-1 flex-col gap-2.5 rounded-card p-0.5 transition-colors duration-150 ${
            highlighted ? 'bg-cerulean-tint/70 outline-2 outline-dashed outline-cerulean' : ''
          }`}
        >
          {children}
          {cards.length === 0 && (
            <li className="rounded-card border border-dashed border-control px-3 py-6 text-center text-small text-ink-muted">
              No deals
            </li>
          )}
        </ol>
      </SortableContext>
      {hidden > 0 && onShowMore && (
        <Button variant="secondary" size="sm" className="mt-2.5 w-full" onPress={onShowMore}>
          Show more ({count(hidden)} more in {s.name})
        </Button>
      )}
    </section>
  );
}
