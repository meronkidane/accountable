// A card on the board (PIPE-2). It isn't a control itself: its link, drag handle and menu are separate.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { memo, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { date, money } from '../../lib/format';
import { LateBadge } from '../badges';
import { LOST_REASON, type StageKey } from '../stages';
import type { CardData } from './api';
import { CardMenu } from './CardMenu';

export function CardBody({
  card,
  stage,
  handle,
  menu,
  link = true,
}: {
  card: CardData;
  stage: StageKey;
  handle?: ReactNode;
  menu?: ReactNode;
  link?: boolean;
}) {
  const when = stage === 'won' ? 'Closed ' : stage === 'lost' ? 'Lost ' : '';
  return (
    <>
      {/* The handle and More button sit in the top-right corner, over the card's padding. A float keeps
          the name's first line clear of them, and its later lines use the card's full width. */}
      <div className="flow-root">
        <span aria-hidden className="float-right ml-1 h-[1.625rem] w-[3.75rem]" />
        {link ? (
          <Link
            to={`/deals/${card.id}`}
            className="text-list leading-[1.2rem] font-semibold break-words hover:underline focus-visible:underline"
          >
            {card.name}
          </Link>
        ) : (
          <span className="text-list leading-[1.2rem] font-semibold break-words">{card.name}</span>
        )}
        <p className="mt-0.5 text-small text-ink-muted">{card.organization.name}</p>
      </div>
      {(handle || menu) && (
        <div className="absolute top-1.5 right-1 flex">
          {handle}
          {menu}
        </div>
      )}
      <p className="num mt-2.5 text-card-value font-semibold tracking-[-0.02em]">{money(card.value)}</p>
      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-tiny text-ink-muted">
        {card.is_late && <LateBadge />}
        <span>
          {when}
          <span className="num">{date(card.close_date)}</span>
        </span>
      </p>
      {stage === 'lost' && card.lost_reason && (
        <span className="mt-1.5 inline-block rounded-full bg-raspberry-tint px-2 text-tiny font-medium text-ink">
          {LOST_REASON[card.lost_reason]}
        </span>
      )}
    </>
  );
}

/** What a card's menu can do. The board passes one stable object, so cards only re-render when they change. */
export interface CardActions {
  moveTo: (id: number, name: string, to: StageKey) => void;
  moveBy: (id: number, stage: StageKey, index: number, delta: number) => void;
  edit: (id: number) => void;
  remove: (id: number, name: string) => void;
}

export const SortableCard = memo(function SortableCard({
  card,
  stage,
  justWon,
  index,
  count,
  actions,
}: {
  card: CardData;
  stage: StageKey;
  justWon: boolean;
  index: number;
  count: number;
  actions: CardActions;
}) {
  const menu = useMemo(
    () => (
      <CardMenu
        name={card.name}
        stage={stage}
        canMoveUp={index > 0}
        canMoveDown={index < count - 1}
        onMoveTo={(to) => actions.moveTo(card.id, card.name, to)}
        onMoveUp={() => actions.moveBy(card.id, stage, index, -1)}
        onMoveDown={() => actions.moveBy(card.id, stage, index, 1)}
        onEdit={() => actions.edit(card.id)}
        onDelete={() => actions.remove(card.id, card.name)}
      />
    ),
    [card.id, card.name, stage, index, count, actions],
  );
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { stage },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };
  // While a card is dragged, every card re-renders on each pointer move to update its position.
  // The contents don't change then, so they're kept as they are.
  const body = useMemo(
    () => (
      <CardBody
        card={card}
        stage={stage}
        menu={menu}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            aria-label={`Move ${card.name}`}
            className="grid size-8 shrink-0 cursor-grab place-items-center rounded-lg text-ink-muted outline-none hover:bg-page hover:text-ink focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <GripVertical aria-hidden size={16} strokeWidth={1.75} />
          </button>
        }
      />
    ),
    [card, stage, menu, attributes, setActivatorNodeRef],
  );
  return (
    <li
      ref={setNodeRef}
      style={style}
      {...listeners}
      data-card={card.id}
      className={`relative cursor-grab rounded-card px-3.5 pt-3 pb-3.5 pr-2.5 transition-shadow duration-150 [content-visibility:auto] [contain-intrinsic-size:auto_8.5rem] ${
        isDragging
          ? 'border-2 border-dashed border-control bg-transparent shadow-none [&>*]:invisible'
          : justWon
            ? 'bg-green-tint shadow-[0_0_0_2px_var(--color-green-strong)]'
            : 'bg-surface shadow-card'
      }`}
    >
      {body}
    </li>
  );
});

export function OverlayCard({ card, stage }: { card: CardData; stage: StageKey }) {
  return (
    <div className="relative cursor-grabbing rounded-card bg-surface px-3.5 pt-3 pb-3.5 pr-2.5 shadow-lifted rotate-[1.5deg]">
      <CardBody card={card} stage={stage} link={false} />
    </div>
  );
}
