// The board: six columns of cards, moved by mouse, keyboard or menu (PIPE-3 to PIPE-6).
// Moves are optimistic: the board and its totals change at once, and a failure puts the card back.
import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  getFirstCollision,
  KeyboardSensor,
  type KeyboardCoordinateGetter,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { announce } from '../../app/a11y';
import { errorMessage } from '../../lib/api/client';
import { client, unwrap } from '../../lib/api/client';
import { moveDeal } from '../deals/api';
import { LostReasonDialog } from '../deals/LostReasonDialog';
import { useForms } from '../forms';
import { keys, refreshAfterChange } from '../queryKeys';
import { STAGES, type LostReason, type StageKey } from '../stages';
import * as say from './announcements';
import type { PipelineData } from './api';
import { afterIdFor, columnsOf, columnTotals, findCard, moveCard, rebuild, type Columns } from './board';
import { Column, columnId } from './Column';
import { OverlayCard, SortableCard, type CardActions } from './DealCard';

const isColumnId = (id: UniqueIdentifier) => typeof id === 'string' && id.startsWith('column:');
const stageOfColumn = (id: UniqueIdentifier) => String(id).slice('column:'.length) as StageKey;

const PAGE_OF_CARDS = 100;

export function Board({ data }: { data: PipelineData }) {
  const queryClient = useQueryClient();
  const forms = useForms();
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const columns = useMemo(() => dragColumns ?? columnsOf(data), [dragColumns, data]);
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const [activeId, setActiveId] = useState<number | null>(null);
  const origin = useRef<{ stage: StageKey; index: number } | null>(null);
  const movedSincePickup = useRef(false);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const recentlyMoved = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      recentlyMoved.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [dragColumns]);
  const [pendingLost, setPendingLost] = useState<{ id: number; name: string; index: number } | null>(null);
  const [justWon, setJustWon] = useState<number | null>(null);
  // Each column shows its first 100 cards, so dragging stays smooth with a big pipeline (3.9).
  const [shown, setShown] = useState<Partial<Record<StageKey, number>>>({});
  const limitOf = (stage: StageKey) => shown[stage] ?? PAGE_OF_CARDS;

  const containerOf = useCallback((id: UniqueIdentifier): StageKey | null => {
    if (isColumnId(id)) return stageOfColumn(id);
    return findCard(columnsRef.current, Number(id))?.stage ?? null;
  }, []);

  /** Saves a move. The board changes at once; if the server says no, the card goes back. Says whether it saved. */
  const commitMove = useCallback(
    async (id: number, to: StageKey, index: number, lostReason?: LostReason): Promise<boolean> => {
      await queryClient.cancelQueries({ queryKey: keys.pipeline() });
      const before = queryClient.getQueryData<PipelineData>(keys.pipeline());
      if (!before) return false;
      const found = findCard(columnsOf(before), id);
      if (!found) return false;
      let movedColumns = moveCard(columnsOf(before), id, to, index, before.today);
      if (to === 'lost' && lostReason) {
        movedColumns = {
          ...movedColumns,
          lost: movedColumns.lost.map((c) => (c.id === id ? { ...c, lost_reason: lostReason } : c)),
        };
      }
      const after = rebuild(before, movedColumns);
      queryClient.setQueryData(keys.pipeline(), after);
      setJustWon(to === 'won' && found.stage !== 'won' ? id : null);
      const afterId = afterIdFor(movedColumns, id);
      try {
        const result = await moveDeal(id, { stage: to, after_id: afterId, lost_reason: lostReason ?? null });
        if (to === 'won' && found.stage !== 'won') {
          const message = result.new_customer
            ? `${found.card.name} won. ${result.new_customer.name} is now a customer.`
            : `${found.card.name} won.`;
          toast.success(message);
          announce(message);
        } else if (found.stage !== to) {
          const message = `${found.card.name} moved to ${STAGES.find((s) => s.key === to)!.name}.`;
          toast.success(message);
          announce(message);
        }
        return true;
      } catch (error) {
        queryClient.setQueryData(keys.pipeline(), before);
        setJustWon(null);
        const message = `${found.card.name} couldn't be moved. ${errorMessage(error)}`;
        toast.error(message);
        announce(message);
        return false;
      } finally {
        void refreshAfterChange(queryClient);
      }
    },
    [queryClient],
  );

  // Keyboard: up and down within a column, left and right to the next column (PIPE-4).
  const coordinateGetter: KeyboardCoordinateGetter = useCallback((event, args) => {
    const { context } = args;
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      const { active, over, collisionRect, droppableRects } = context;
      if (!active || !collisionRect) return undefined;
      const current =
        (over ? (isColumnId(over.id) ? stageOfColumn(over.id) : findCard(columnsRef.current, Number(over.id))?.stage) : null) ??
        findCard(columnsRef.current, Number(active.id))?.stage;
      const i = STAGES.findIndex((s) => s.key === current);
      const j = i + (event.code === 'ArrowRight' ? 1 : -1);
      if (i < 0 || j < 0 || j >= STAGES.length) return undefined;
      const target = STAGES[j].key;
      const cards = columnsRef.current[target].filter((c) => c.id !== active.id);
      let best: { left: number; top: number } | null = null;
      let distance = Infinity;
      for (const c of cards) {
        const rect = droppableRects.get(c.id);
        if (!rect) continue;
        const d = Math.abs(rect.top - collisionRect.top);
        if (d < distance) {
          distance = d;
          best = rect;
        }
      }
      const rect = best ?? droppableRects.get(columnId(target));
      return rect ? { x: rect.left + 1, y: rect.top + 1 } : undefined;
    }
    if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
      // Up and down stay in the card's own column: dnd-kit's own placement, over this column's cards only.
      const { active, droppableContainers } = context;
      const own = active ? findCard(columnsRef.current, Number(active.id)) : null;
      if (!own) return undefined;
      const ids = new Set<UniqueIdentifier>(columnsRef.current[own.stage].map((c) => c.id));
      const limited = {
        get: (id: UniqueIdentifier) => droppableContainers.get(id),
        getEnabled: () => droppableContainers.getEnabled().filter((c) => ids.has(c.id)),
      } as unknown as typeof droppableContainers;
      return sortableKeyboardCoordinates(event, { ...args, context: { ...context, droppableContainers: limited } });
    }
    return sortableKeyboardCoordinates(event, args);
  }, []);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );

  // Over a column with cards, aim at the nearest card in it.
  // Right after a card changes column, the layout shifts under the pointer. Until it settles, keep the
  // last target, or the card can bounce between two columns forever (dnd-kit's multiple-containers advice).
  const collisionDetection: CollisionDetection = useCallback((args) => {
    if (recentlyMoved.current && lastOverId.current != null) return [{ id: lastOverId.current }];
    const pointer = pointerWithin(args);
    const hits = pointer.length > 0 ? pointer : rectIntersection(args);
    let overId = getFirstCollision(hits, 'id');
    if (overId === null) return [];
    if (isColumnId(overId)) {
      const ids = columnsRef.current[stageOfColumn(overId)].map((c) => c.id);
      if (ids.length) {
        const nearest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => ids.includes(Number(c.id))),
        });
        overId = nearest[0]?.id ?? overId;
      }
    }
    lastOverId.current = overId;
    return [{ id: overId }];
  }, []);

  const position = (activeIdValue: UniqueIdentifier, overId: UniqueIdentifier) => {
    const stage = isColumnId(overId) ? stageOfColumn(overId) : findCard(columnsRef.current, Number(overId))?.stage;
    if (!stage) return null;
    const list = columnsRef.current[stage];
    const has = list.some((c) => c.id === activeIdValue);
    const total = has ? list.length : list.length + 1;
    if (isColumnId(overId)) {
      const at = has ? list.findIndex((c) => c.id === activeIdValue) + 1 : total;
      return { stage, at, total };
    }
    return { stage, at: list.findIndex((c) => c.id === Number(overId)) + 1, total };
  };
  const nameOf = (id: UniqueIdentifier) => findCard(columnsRef.current, Number(id))?.card.name ?? 'The deal';

  const announcements = {
    onDragStart({ active }: { active: { id: UniqueIdentifier } }) {
      const found = findCard(columnsRef.current, Number(active.id));
      if (!found) return undefined;
      return say.pickedUp(found.card.name, found.stage, found.index + 1, columnsRef.current[found.stage].length);
    },
    onDragOver({ active, over }: { active: { id: UniqueIdentifier }; over: { id: UniqueIdentifier } | null }) {
      // Right after picking up, the card is over itself: the pick-up message says it all.
      if (over && over.id === active.id && !movedSincePickup.current) return undefined;
      movedSincePickup.current = true;
      if (!over) return `${nameOf(active.id)} is no longer over a column.`;
      const p = position(active.id, over.id);
      return p ? say.over(nameOf(active.id), p.stage, p.at, p.total) : undefined;
    },
    onDragEnd({ active, over }: { active: { id: UniqueIdentifier }; over: { id: UniqueIdentifier } | null }) {
      if (!over) return say.cancelled(nameOf(active.id), origin.current?.stage ?? 'new');
      const stage = containerOf(over.id) ?? 'new';
      return say.dropped(nameOf(active.id), stage);
    },
    onDragCancel({ active }: { active: { id: UniqueIdentifier } }) {
      return say.cancelled(nameOf(active.id), origin.current?.stage ?? 'new');
    },
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    void queryClient.cancelQueries({ queryKey: keys.pipeline() });
    const found = findCard(columns, Number(active.id));
    origin.current = found ? { stage: found.stage, index: found.index } : null;
    movedSincePickup.current = false;
    setActiveId(Number(active.id));
    setDragColumns(columns);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = containerOf(active.id);
    const to = containerOf(over.id);
    if (!from || !to || from === to) return;
    recentlyMoved.current = true;
    setDragColumns((current) => {
      const cols = current ?? columns;
      const index = isColumnId(over.id) ? cols[to].length : cols[to].findIndex((c) => c.id === Number(over.id));
      return moveCard(cols, Number(active.id), to, index < 0 ? cols[to].length : index, data.today);
    });
  };

  const finish = () => {
    lastOverId.current = null;
    recentlyMoved.current = false;
    setDragColumns(null);
    setActiveId(null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = Number(active.id);
    const start = origin.current;
    let cols = dragColumns ?? columns;
    finish();
    if (!over || !start) return;
    const here = findCard(cols, id);
    if (!here) return;
    if (!isColumnId(over.id) && Number(over.id) !== id) {
      const overFound = findCard(cols, Number(over.id));
      if (overFound && overFound.stage === here.stage) cols = moveCard(cols, id, here.stage, overFound.index, data.today);
    }
    const final = findCard(cols, id)!;
    if (final.stage === start.stage && final.index === start.index) return;
    if (final.stage === 'lost' && start.stage !== 'lost') {
      setPendingLost({ id, name: final.card.name, index: final.index });
      return;
    }
    void commitMove(id, final.stage, final.index);
  };

  const activeCard = activeId !== null ? findCard(columns, activeId) : null;
  const overStage = activeCard?.stage ?? null;

  const moveBy = (id: number, stage: StageKey, index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= columns[stage].length) return;
    const name = findCard(columns, id)!.card.name;
    const total = columns[stage].length;
    // Only a saved move is announced: a refused one has already said it couldn't be moved.
    void commitMove(id, stage, target).then((saved) => {
      if (saved) announce(say.moved(name, stage, target + 1, total));
    });
  };

  const moveTo = (id: number, name: string, to: StageKey) => {
    if (to === 'lost') setPendingLost({ id, name, index: 0 });
    else void commitMove(id, to, 0);
  };

  // One stable object for every card's menu, calling the latest handlers, so cards can skip re-rendering.
  const latest = useRef({ moveTo: (..._: Parameters<CardActions['moveTo']>) => {}, moveBy: (..._: Parameters<CardActions['moveBy']>) => {}, edit: (_: number) => {}, remove: (_: number, __: string) => {} });
  const actions = useMemo<CardActions>(
    () => ({
      moveTo: (...a) => latest.current.moveTo(...a),
      moveBy: (...a) => latest.current.moveBy(...a),
      edit: (id) => latest.current.edit(id),
      remove: (id, name) => latest.current.remove(id, name),
    }),
    [],
  );

  const editDeal = async (id: number) => {
    const deal = await queryClient.fetchQuery({
      queryKey: keys.deal(id),
      queryFn: () => unwrap(client.GET('/api/deals/{deal_id}', { params: { path: { deal_id: id } } })),
    });
    forms.editDeal(deal);
  };
  latest.current = {
    moveTo,
    moveBy,
    edit: (id) => void editDeal(id),
    remove: (id, name) => forms.remove('deal', id, name),
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={finish}
        accessibility={{ announcements, screenReaderInstructions: { draggable: say.instructions } }}
      >
        <div className="relative -mx-1 overflow-x-auto px-1 pb-4" data-testid="board">
          <div className="grid min-w-[70rem] grid-cols-6 gap-3.5">
            {STAGES.map((s) => {
              const cards = columns[s.key];
              return (
                <Column
                  key={s.key}
                  stage={s.key}
                  cards={cards}
                  totals={dragColumns ? columnTotals(columnsOf(data)[s.key], s.key) : columnTotals(cards, s.key)}
                  highlighted={overStage === s.key}
                  onAdd={() => forms.newDeal({ stage: s.key }, { link: false })}
                  hidden={Math.max(0, cards.length - limitOf(s.key))}
                  onShowMore={() => setShown((m) => ({ ...m, [s.key]: limitOf(s.key) + PAGE_OF_CARDS }))}
                >
                  {cards.slice(0, limitOf(s.key)).map((card, index) => (
                    <SortableCard
                      key={card.id}
                      card={card}
                      stage={s.key}
                      justWon={justWon === card.id}
                      index={index}
                      count={cards.length}
                      actions={actions}
                    />
                  ))}
                </Column>
              );
            })}
          </div>
        </div>
        <DragOverlay dropAnimation={{ duration: 180 }}>
          {activeCard ? <OverlayCard card={activeCard.card} stage={activeCard.stage} /> : null}
        </DragOverlay>
      </DndContext>
      <LostReasonDialog
        dealName={pendingLost?.name ?? ''}
        isOpen={!!pendingLost}
        onCancel={() => setPendingLost(null)}
        onConfirm={(reason) => {
          const p = pendingLost!;
          setPendingLost(null);
          void commitMove(p.id, 'lost', p.index, reason);
        }}
      />
    </>
  );
}
