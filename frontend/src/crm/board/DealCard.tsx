import { Ellipsis } from "lucide-react";
import { memo, type KeyboardEvent, type MouseEvent, type TouchEvent } from "react";
import { Link } from "react-router";

import { Chip } from "../../components/Chip";
import { formatDate } from "../../lib/dates";
import { money } from "../../lib/money";
import { isLate } from "../deals";
import type { Deal } from "../queries";

export const CARD_CLASS = "block rounded-card px-[13px] py-3";

function background(late: boolean) {
  return late ? "bg-late-tint" : "bg-panel";
}

function Line({ text, muted }: { text: string; muted?: boolean }) {
  return (
    <div title={text} className={`truncate ${muted ? "text-[13px] leading-[18px] text-muted" : "mt-1 font-semibold"}`}>
      {text}
    </div>
  );
}

type ContentProps = { deal: Deal; late: boolean };

/** Only what's shown counts. A drop renumbers its column, and that shouldn't redraw every card in it. */
function sameContent(a: ContentProps, b: ContentProps) {
  return (
    a.late === b.late &&
    a.deal.value === b.deal.value &&
    a.deal.name === b.deal.name &&
    a.deal.organization_name === b.deal.organization_name &&
    a.deal.main_contact_name === b.deal.main_contact_name &&
    a.deal.probability === b.deal.probability &&
    a.deal.close_date === b.deal.close_date
  );
}

/**
 * Memoized apart from the card, so a card that only slides aside during a drag
 * redraws its wrapper and not its text: a drag into a long column moves hundreds.
 */
const CardContent = memo(function CardContent({ deal, late }: ContentProps) {
  return (
    <>
      {/* Room on the right for the menu button, which sits beside the value. */}
      <div className="num flex items-center justify-between pr-6 text-[19px] leading-[26px] font-medium tracking-[-0.02em] touch:pr-9">
        <span>{money(deal.value)}</span>
        {late && (
          <span className="flex font-sans">
            <Chip tone="alert">Late</Chip>
          </span>
        )}
      </div>
      <Line text={deal.name} />
      <Line text={deal.organization_name ?? "None"} muted />
      <Line text={deal.main_contact_name ?? "None"} muted />
      <div className="num mt-1.5 flex justify-between text-[12px] leading-[18px] text-muted">
        <span>{deal.probability}%</span>
        <span>{formatDate(deal.close_date)}</span>
      </div>
    </>
  );
}, sameContent);

/** Picks a card up, by mouse, touch or keyboard, and opens its move menu. The same for every card. */
export type CardHandlers = {
  onMouseDown: (event: MouseEvent<HTMLElement>) => void;
  onTouchStart: (event: TouchEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onMenu: (dealId: number, button: HTMLElement) => void;
};

type CardProps = {
  deal: Deal;
  today: string;
  /** The card being dragged keeps its place in the list, unseen, until it lands. */
  dragging: boolean;
  landed: boolean;
  /** Pixels up or down, while another card is dragged. */
  offset: number;
  handlers: CardHandlers;
};

function sameCard(a: CardProps, b: CardProps) {
  return (
    a.today === b.today &&
    a.dragging === b.dragging &&
    a.landed === b.landed &&
    a.offset === b.offset &&
    a.handlers === b.handlers &&
    a.deal.id === b.deal.id &&
    a.deal.stage === b.deal.stage &&
    sameContent({ deal: a.deal, late: false }, { deal: b.deal, late: false })
  );
}

/**
 * The wrapper is what's dragged and measured, and the link inside it opens the deal and picks it up. The menu button sits
 * beside the link rather than in it, since a button can't go inside a link.
 */
export const DealCard = memo(function DealCard({ deal, today, dragging, landed, offset, handlers }: CardProps) {
  const late = isLate(deal, today);
  return (
    // Held by touch, the card's text can't be selected, so the phone shows no copy menu.
    <div
      data-deal-id={deal.id}
      style={offset ? { transform: `translateY(${offset}px)` } : undefined}
      className={`relative flex-none touch-manipulation select-none [-webkit-touch-callout:none] ${dragging ? "opacity-0" : ""} ${landed ? "animate-settle" : ""}`}
    >
      <Link
        to={`/deals/${deal.id}`}
        draggable={false}
        onMouseDown={handlers.onMouseDown}
        onTouchStart={handlers.onTouchStart}
        onKeyDown={handlers.onKeyDown}
        data-testid="deal-card"
        data-deal={deal.name}
        aria-roledescription="draggable deal"
        aria-describedby="board-instructions"
        title={`${deal.name}, ${deal.organization_name ?? "no organization"}`}
        className={`${CARD_CLASS} ${background(late)} cursor-grab`}
      >
        <CardContent deal={deal} late={late} />
      </Link>
      <button
        type="button"
        data-move-menu
        aria-label="Move deal"
        aria-haspopup="menu"
        onClick={(event) => handlers.onMenu(deal.id, event.currentTarget)}
        className="absolute top-2.5 right-2 inline-flex size-7 items-center justify-center rounded-control text-muted hover:bg-page hover:text-ink touch:top-0 touch:right-0 touch:size-11"
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>
    </div>
  );
}, sameCard);

/** What follows the pointer. A dragged card lifts with a soft shadow. */
export function DealCardLifted({ deal, today }: { deal: Deal; today: string }) {
  const late = isLate(deal, today);
  return (
    <div className={`${CARD_CLASS} ${background(late)} cursor-grabbing shadow-lift`}>
      <CardContent deal={deal} late={late} />
    </div>
  );
}
