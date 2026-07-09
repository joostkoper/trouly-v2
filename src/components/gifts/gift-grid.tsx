"use client";
import { CSSProperties, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Modifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Gift } from '@/types';
import { GiftCard } from '@/components/gifts/gift-card';
import { Plus, GripVertical, Edit, Trash2, Check, ArrowUp, ArrowDown } from 'lucide-react';

interface GiftGridProps {
  gifts: Gift[];
  isOwner?: boolean;
  onAddGift?: () => void;
  onEditGift?: (gift: Gift) => void;
  onDeleteGift?: (gift: Gift) => void;
  onClaimGift?: (gift: Gift) => void;
  showClaimButton?: boolean;
  onReorder?: (gifts: Gift[]) => void;
  selectedGiftIds?: string[];
  onToggleSelect?: (giftId: string, selected: boolean) => void;
  selectionMode?: boolean;
  wrapWithContainer?: boolean;
  titleClassName?: string;
  onGiftClick?: (gift: Gift) => void; // optional generic click handler (e.g., guest navigation)
}

type SortableInstance = ReturnType<typeof useSortable>;

type SortableAttributes = SortableInstance['attributes'];
type SortableListeners = SortableInstance['listeners'];

type SortableBridgeProps = {
  setNodeRef: (node: HTMLElement | null) => void;
  attributes: SortableAttributes;
  listeners?: SortableListeners;
  style: CSSProperties;
  isDragging: boolean;
};

interface GiftGridItemProps {
  gift: Gift;
  isOwner: boolean;
  showCheckboxes: boolean;
  isSelected: boolean;
  selectionActive: boolean;
  onToggleSelect?: (giftId: string, selected: boolean) => void;
  onEditGift?: (gift: Gift) => void;
  onDeleteGift?: (gift: Gift) => void;
  onClaimGift?: (gift: Gift) => void;
  showClaimButton: boolean;
  enableReorder: boolean;
  itemWidthClasses: string;
  sortableProps?: SortableBridgeProps;
  titleClassName?: string;
  onGiftClick?: (gift: Gift) => void;
  forceControlsVisible?: boolean;
  disableCardClick?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

interface GiftTileProps {
  gift: Gift;
  isOwner: boolean;
  showCheckboxes: boolean;
  isSelected: boolean;
  selectionActive: boolean;
  onToggleSelect?: (giftId: string, selected: boolean) => void;
  onEditGift?: (gift: Gift) => void;
  onDeleteGift?: (gift: Gift) => void;
  onClaimGift?: (gift: Gift) => void;
  showClaimButton: boolean;
  showDragHandle: boolean;
  dragListeners?: SortableListeners;
  isDragVisual?: boolean;
  titleClassName?: string;
  onGiftClick?: (gift: Gift) => void;
  forceControlsVisible?: boolean;
  disableCardClick?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

const EASE = [0.16, 1, 0.3, 1] as const;
const EASE_CSS = `cubic-bezier(${EASE.join(', ')})`;
const DURATION = 0.28;
const TRANSFORM_TRANSITION = `transform ${DURATION}s ${EASE_CSS}`;
const DROP_ANIMATION = {
  duration: 600,
  easing: EASE_CSS,
  dragSourceOpacity: 0.9,
} as const;

const ACTION_BUTTON_CLASSES =
  'flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white/90 text-gray-600 shadow-sm transition duration-200 ease-out hover:bg-white hover:text-[#5E3C44] hover:shadow-md hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E3C44]/40 active:scale-95';

function GiftTile({
  gift,
  isOwner,
  showCheckboxes,
  isSelected,
  selectionActive,
  onToggleSelect,
  onEditGift,
  onDeleteGift,
  onClaimGift,
  showClaimButton,
  showDragHandle,
  dragListeners,
  isDragVisual = false,
  titleClassName,
  onGiftClick,
  forceControlsVisible = false,
  disableCardClick = false,
  onMoveUp,
  onMoveDown,
  canMoveUp = true,
  canMoveDown = true,
}: GiftTileProps) {
  const checkbox = showCheckboxes ? (
    <div
      className={`absolute left-3 top-3 z-20 transition-opacity ${
        (forceControlsVisible || selectionActive || isSelected)
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-active:opacity-100 group-active:pointer-events-auto'
      }`}
    >
      <label className="flex cursor-pointer items-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(event) => onToggleSelect?.(gift.id, event.target.checked)}
          className="sr-only"
        />
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-md border transition-all duration-200 ease-out ${
            isSelected
              ? 'border-black bg-black shadow-[0_6px_20px_rgba(0,0,0,0.25)]'
              : 'border-gray-300 bg-white/90 shadow-sm group-hover:border-[#5E3C44] group-hover:bg-white'
          }`}
        >
          <Check
            className={`h-3.5 w-3.5 transition-opacity duration-150 ${
              isSelected ? 'opacity-100 text-white' : 'opacity-0 text-white'
            }`}
          />
        </span>
      </label>
    </div>
  ) : null;

  const ownerActionsVisible = isOwner && (onEditGift || onDeleteGift);

  const ownerActions = ownerActionsVisible ? (
    <div className={`absolute top-3 right-3 z-20 flex gap-2 transition-opacity duration-200 ${
      forceControlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto'
    }`}>
      {onEditGift && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (gift.is_hidden) return;
            onEditGift(gift);
          }}
          aria-label="Bewerk cadeau"
          className={`${ACTION_BUTTON_CLASSES} ${gift.is_hidden ? 'opacity-50 cursor-not-allowed' : ''}`}
          disabled={Boolean(gift.is_hidden)}
        >
          <Edit className="h-4 w-4" />
        </button>
      )}
      {onDeleteGift && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (gift.is_hidden) return;
            onDeleteGift(gift);
          }}
          aria-label="Verwijder cadeau"
          className={`${ACTION_BUTTON_CLASSES} ${gift.is_hidden ? 'opacity-50 cursor-not-allowed' : ''}`}
          disabled={Boolean(gift.is_hidden)}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  ) : null;

  const dragHandle = showDragHandle ? (
    <button
      type="button"
      aria-label="Versleep cadeau"
      {...(dragListeners ?? {})}
      className={`absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex transition-opacity duration-200 ${
        forceControlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto'
      } ${ACTION_BUTTON_CLASSES}`}
    >
      <GripVertical className="h-4 w-4" />
    </button>
  ) : null;

  return (
    <div
      className={`relative bg-transparent ${isDragVisual ? 'pointer-events-none' : ''}`}
      style={
        isDragVisual
          ? {
              boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              opacity: 0.95,
              borderRadius: '0.75rem',
              backgroundColor: '#F8FAFC',
            }
          : undefined
      }
    >
      {checkbox}
      {ownerActions}
      {dragHandle}
      {(onMoveUp || onMoveDown) && (
        <div className="absolute bottom-2 right-2 z-20 flex gap-2">
          {onMoveUp && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
              disabled={!canMoveUp}
              aria-label="Verplaats omhoog"
              className={`${ACTION_BUTTON_CLASSES} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
              disabled={!canMoveDown}
              aria-label="Verplaats omlaag"
              className={`${ACTION_BUTTON_CLASSES} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      <div
        onClick={() => {
          if (disableCardClick) return;
          if (isOwner && onEditGift && !selectionActive && !isDragVisual) {
            if (gift.is_hidden) return;
            onEditGift(gift);
          } else if (!isOwner && onGiftClick && !selectionActive && !isDragVisual) {
            onGiftClick(gift);
          }
        }}
        className="relative z-10"
        role={isOwner && onEditGift && !selectionActive && !gift.is_hidden ? 'button' : undefined}
        aria-label={isOwner && onEditGift && !selectionActive && !gift.is_hidden ? 'Bewerk cadeau' : undefined}
      >
        <GiftCard
          gift={gift}
          isOwner={isOwner}
          onClaim={onClaimGift}
          showClaimButton={showClaimButton}
          isSelected={isSelected}
          selectionMode={selectionActive}
          isDragVisual={isDragVisual}
          titleClassName={titleClassName}
        />
      </div>
    </div>
  );
}

function AddGiftCard({ onAddGift, itemWidthClasses }: { onAddGift: () => void; itemWidthClasses: string }) {
  return (
    <div className={`group relative list-none bg-transparent ${itemWidthClasses} min-h-[240px]`}>
      <div
        onClick={onAddGift}
        className="relative z-10 cursor-pointer transition-all duration-300 ease-out"
      >
        <div className="relative aspect-[16/10] flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-gray-300 bg-white transition-all duration-300 ease-out group-hover:border-red-400 group-hover:bg-red-50">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 transition-colors duration-300 group-hover:bg-red-100">
            <Plus className="h-6 w-6 text-gray-500 transition-colors duration-300 group-hover:text-[#5E3C44]" />
          </div>
          <p className="text-sm font-medium text-center text-gray-500 transition-colors duration-300 group-hover:text-[#5E3C44]">
            Cadeau Toevoegen
          </p>
        </div>
      </div>
    </div>
  );
}

type SortableGiftGridItemProps = Omit<GiftGridItemProps, 'sortableProps'>;

function SortableGiftGridItem(props: SortableGiftGridItemProps) {
  const { gift, enableReorder } = props;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useSortable({
    id: gift.id,
    disabled: !enableReorder,
    data: { gift },
  });

  const style: CSSProperties = {
    transform: transform ? CSS.Transform.toString(transform) : undefined,
    transition: isDragging ? 'transform 0s linear 0s' : TRANSFORM_TRANSITION,
    willChange: 'transform',
    visibility: isDragging ? 'hidden' : undefined,
    pointerEvents: isDragging ? 'none' : undefined,
  };

  return (
    <GiftGridItem
      {...props}
      sortableProps={{
        setNodeRef,
        attributes,
        listeners: enableReorder ? listeners : undefined,
        style,
        isDragging,
      }}
    />
  );
}

function GiftGridItem({
  gift,
  isOwner,
  showCheckboxes,
  isSelected,
  selectionActive,
  onToggleSelect,
  onEditGift,
  onDeleteGift,
  onClaimGift,
  showClaimButton,
  enableReorder,
  itemWidthClasses,
  sortableProps,
  titleClassName,
  onGiftClick,
  forceControlsVisible,
  disableCardClick,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: GiftGridItemProps) {
  const isDragging = sortableProps?.isDragging ?? false;
  const containerStyle = sortableProps?.style;
  const dragListeners = enableReorder ? sortableProps?.listeners : undefined;

  const baseClasses = `group relative list-none bg-transparent ${itemWidthClasses} min-h-[240px] ${
    enableReorder ? 'cursor-grab select-none active:cursor-grabbing' : ''
  } ${isDragging ? 'z-30' : ''}`;

  return (
    <div
      ref={sortableProps?.setNodeRef}
      {...(sortableProps?.attributes ?? {})}
      style={containerStyle}
      className={baseClasses}
    >
      <GiftTile
        gift={gift}
        isOwner={isOwner}
        showCheckboxes={showCheckboxes}
        isSelected={isSelected}
        selectionActive={selectionActive}
        onToggleSelect={onToggleSelect}
        onEditGift={onEditGift}
        onDeleteGift={onDeleteGift}
        onClaimGift={onClaimGift}
        showClaimButton={showClaimButton}
        showDragHandle={enableReorder}
        dragListeners={dragListeners}
        titleClassName={titleClassName}
        onGiftClick={onGiftClick}
        forceControlsVisible={!!forceControlsVisible}
        disableCardClick={!!disableCardClick}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
      />
    </div>
  );
}

export function GiftGrid({
  gifts,
  isOwner = false,
  onAddGift,
  onEditGift,
  onDeleteGift,
  onClaimGift,
  showClaimButton = true,
  onReorder,
  selectedGiftIds = [],
  onToggleSelect,
  selectionMode = false,
  wrapWithContainer = true,
  titleClassName,
  onGiftClick,
}: GiftGridProps) {
  // Detect coarse pointer (touch) to improve mobile UX
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(pointer: coarse)');
    const update = () => setIsCoarsePointer(!!mql.matches);
    update();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    }
    mql.addListener?.(update);
    return () => mql.removeListener?.(update);
  }, []);

  const canReorder = Boolean(isOwner && onReorder);
  const selectionActive = selectionMode || selectedGiftIds.length > 0;
  const enableReorder = canReorder && !selectionActive && !isCoarsePointer;
  const selectedSet = useMemo(() => new Set(selectedGiftIds), [selectedGiftIds]);
  const showCheckboxes = Boolean(isOwner && onToggleSelect);

  // Layout: grid container width and padding
  const gridWrapperClasses = 'mx-auto max-w-screen-2xl px-6 lg:px-12';
  // Responsive columns
  const gridClasses = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6';
  const itemWidthClasses = 'w-full min-w-[360px]';

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 10 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const giftIds = useMemo(() => gifts.map((gift) => gift.id), [gifts]);
  const [activeGift, setActiveGift] = useState<Gift | null>(null);
  const [activeRect, setActiveRect] = useState<{ width: number; height: number } | null>(null);
  const originalBodyOverflowRef = useRef<string>('');
  const originalBodyTouchActionRef = useRef<string>('');

  const overlayModifiers = useMemo<Modifier[]>(() => {
    const snapToActiveDroppable: Modifier = ({ transform, over, activeNodeRect }) => {
      if (!transform || !over || !activeNodeRect) {
        return transform;
      }

      const overRect = over.rect;
      if (!overRect) {
        return transform;
      }

      const targetCenterX = overRect.left + overRect.width / 2;
      const targetCenterY = overRect.top + overRect.height / 2;
      const originCenterX = activeNodeRect.left + activeNodeRect.width / 2;
      const originCenterY = activeNodeRect.top + activeNodeRect.height / 2;

      return {
        ...transform,
        x: targetCenterX - originCenterX,
        y: targetCenterY - originCenterY,
      };
    };

    return [snapToActiveDroppable];
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    if (!enableReorder) {
      return;
    }

    const activeGiftData = event.active.data.current as { gift?: Gift } | undefined;
    const gift = activeGiftData?.gift ?? gifts.find((item) => item.id === event.active.id) ?? null;
    const initialRect = event.active.rect.current?.initial;

    setActiveGift(gift);
    setActiveRect(initialRect ? { width: initialRect.width, height: initialRect.height } : null);

    // On touch devices, lock body scroll during drag for better UX
    if (isCoarsePointer) {
      try {
        originalBodyOverflowRef.current = document.body.style.overflow;
        originalBodyTouchActionRef.current = document.body.style.touchAction;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
      } catch {}
    }
  };

  const resetActive = () => {
    setActiveGift(null);
    setActiveRect(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!enableReorder) {
      resetActive();
      if (isCoarsePointer) {
        try {
          document.body.style.overflow = originalBodyOverflowRef.current || '';
          document.body.style.touchAction = originalBodyTouchActionRef.current || '';
        } catch {}
      }
      return;
    }

    const { active, over } = event;

    if (!over || active.id === over.id) {
      resetActive();
      return;
    }

    const oldIndex = gifts.findIndex((gift) => gift.id === active.id);
    const newIndex = gifts.findIndex((gift) => gift.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      resetActive();
      return;
    }

    onReorder?.(arrayMove(gifts, oldIndex, newIndex));
    resetActive();
    if (isCoarsePointer) {
      try {
        document.body.style.overflow = originalBodyOverflowRef.current || '';
        document.body.style.touchAction = originalBodyTouchActionRef.current || '';
      } catch {}
    }
  };

  const handleDragCancel = () => {
    resetActive();
    if (isCoarsePointer) {
      try {
        document.body.style.overflow = originalBodyOverflowRef.current || '';
        document.body.style.touchAction = originalBodyTouchActionRef.current || '';
      } catch {}
    }
  };

  // Safety: ensure body scroll is restored on unmount
  useEffect(() => {
    return () => {
      try {
        document.body.style.overflow = originalBodyOverflowRef.current || '';
        document.body.style.touchAction = originalBodyTouchActionRef.current || '';
      } catch {}
    };
  }, []);

  const wrap = (children: ReactNode) =>
    wrapWithContainer ? (
      <section className={gridWrapperClasses}>{children}</section>
    ) : (
      <>{children}</>
    );

  return (
    <section
      className="w-full"
      style={activeGift ? { touchAction: 'none', overscrollBehavior: 'contain' } : undefined}
    >
      {enableReorder && onReorder ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext items={giftIds} strategy={rectSortingStrategy}>
            {wrap(
              <div className={gridClasses}>
                {gifts.map((gift) => (
                  <SortableGiftGridItem
                    key={gift.id}
                    gift={gift}
                    isOwner={isOwner}
                    showCheckboxes={showCheckboxes}
                    isSelected={selectedSet.has(gift.id)}
                    selectionActive={selectionActive}
                    onToggleSelect={onToggleSelect}
                    onEditGift={onEditGift}
                    onDeleteGift={onDeleteGift}
                    onClaimGift={onClaimGift}
                    showClaimButton={showClaimButton}
                    enableReorder={enableReorder}
                    itemWidthClasses={itemWidthClasses}
                    titleClassName={titleClassName}
                    onGiftClick={onGiftClick}
                    forceControlsVisible={isCoarsePointer}
                    disableCardClick={isCoarsePointer && enableReorder}
                  />
                ))}
                {isOwner && onAddGift && (
                  <AddGiftCard onAddGift={onAddGift} itemWidthClasses={itemWidthClasses} />
                )}
              </div>
            )}
          </SortableContext>

          <DragOverlay dropAnimation={{ ...DROP_ANIMATION }} modifiers={overlayModifiers}>
            {activeGift ? (
              <div
                style={{ width: activeRect?.width, pointerEvents: 'none', transition: 'transform 0s linear 0s' }}
                className="relative bg-transparent"
              >
                <GiftTile
                  gift={activeGift}
                  isOwner={isOwner}
                  showCheckboxes={showCheckboxes}
                  isSelected={selectedSet.has(activeGift.id)}
                  selectionActive={selectionActive}
                  onToggleSelect={onToggleSelect}
                  onEditGift={onEditGift}
                  onDeleteGift={onDeleteGift}
                  onClaimGift={onClaimGift}
                  showClaimButton={showClaimButton}
                  showDragHandle={false}
                  isDragVisual
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        wrap(
          <div className={gridClasses}>
            {gifts.map((gift, index) => (
              <GiftGridItem
                key={gift.id}
                gift={gift}
                isOwner={isOwner}
                showCheckboxes={showCheckboxes}
                isSelected={selectedSet.has(gift.id)}
                selectionActive={selectionActive}
                onToggleSelect={onToggleSelect}
                onEditGift={onEditGift}
                onDeleteGift={onDeleteGift}
                onClaimGift={onClaimGift}
                showClaimButton={showClaimButton}
                enableReorder={false}
                itemWidthClasses={itemWidthClasses}
                titleClassName={titleClassName}
                onGiftClick={onGiftClick}
                forceControlsVisible={isCoarsePointer}
                disableCardClick={false}
                onMoveUp={isCoarsePointer && onReorder ? () => onReorder(arrayMove(gifts, index, Math.max(0, index - 1))) : undefined}
                onMoveDown={isCoarsePointer && onReorder ? () => onReorder(arrayMove(gifts, index, Math.min(gifts.length - 1, index + 1))) : undefined}
                canMoveUp={index > 0}
                canMoveDown={index < gifts.length - 1}
              />
            ))}
            {isOwner && onAddGift && (
              <AddGiftCard onAddGift={onAddGift} itemWidthClasses={itemWidthClasses} />
            )}
          </div>
        )
      )}
    </section>
  );
}
