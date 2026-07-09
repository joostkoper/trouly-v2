'use client';

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Eye, EyeOff, GripVertical } from 'lucide-react';
import { WEDDING_SECTION_DEFINITIONS } from '@/lib/wedding-site-defaults';
import type { WeddingSiteSection } from '@/types/wedding-site';

const labelMap = WEDDING_SECTION_DEFINITIONS.reduce<Record<string, string>>((acc, item) => {
  acc[item.type] = item.label;
  return acc;
}, {});

export type SectionListProps = {
  sections: WeddingSiteSection[];
  selectedId?: string | null;
  onSelect: (sectionId: string) => void;
  onReorder: (next: WeddingSiteSection[]) => void;
  onToggleEnabled: (sectionId: string, next: boolean) => void;
};

function SortableSectionItem({ section, selected, onSelect, onToggle }: { section: WeddingSiteSection; selected: boolean; onSelect: () => void; onToggle: () => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm transition-colors ${
        selected ? 'border-gray-900 bg-gray-50' : 'border-gray-200 bg-white'
      } ${isDragging ? 'shadow-lg' : ''}`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex flex-1 items-center gap-3 text-left"
      >
        <span
          {...attributes}
          {...listeners}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-400 hover:text-gray-600"
          aria-label="Versleep sectie"
        >
          <GripVertical className="h-4 w-4" />
        </span>
        <div className="flex flex-col">
          <span className="font-medium text-gray-900">{labelMap[section.type] ?? section.type}</span>
          {section.type === 'travel' && (
            <span className="text-[11px] uppercase tracking-[0.2em] text-gray-400">Coming soon</span>
          )}
        </div>
      </button>
      <button
        type="button"
        onClick={onToggle}
        className={`ml-2 inline-flex h-8 w-8 items-center justify-center rounded-full border ${
          section.is_enabled ? 'border-green-200 bg-green-50 text-green-700' : 'border-gray-200 bg-gray-50 text-gray-500'
        }`}
        aria-label={section.is_enabled ? 'Verberg sectie' : 'Toon sectie'}
      >
        {section.is_enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function SectionList({ sections, selectedId, onSelect, onReorder, onToggleEnabled }: SectionListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = sections.findIndex((section) => section.id === active.id);
    const newIndex = sections.findIndex((section) => section.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const next = arrayMove(sections, oldIndex, newIndex);
    onReorder(next);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {sections.map((section) => (
            <SortableSectionItem
              key={section.id}
              section={section}
              selected={section.id === selectedId}
              onSelect={() => onSelect(section.id)}
              onToggle={() => onToggleEnabled(section.id, !section.is_enabled)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
