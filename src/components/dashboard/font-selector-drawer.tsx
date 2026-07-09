'use client';

import { useEffect, useMemo, useState } from 'react';
import { SidePanel } from '@/components/ui/side-panel';
import { Input } from '@/components/ui/input';
import { FONT_OPTIONS, type FontOption } from '@/lib/fonts';

interface FontSelectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentFontId?: string;
  savedFontId?: string;
  onSelect: (fontId: string) => void; // updates preview only
  onApply: (fontId: string | undefined) => void; // persists selection
}

export function FontSelectorDrawer({ isOpen, onClose, currentFontId, savedFontId, onSelect, onApply }: FontSelectorDrawerProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const fonts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FONT_OPTIONS;
    return FONT_OPTIONS.filter((f) => f.label.toLowerCase().includes(q) || f.category.toLowerCase().includes(q));
  }, [query]);

  const renderItem = (font: FontOption) => {
    const isActive = currentFontId === font.id;
    const isSaved = savedFontId === font.id;
    return (
      <button
        key={font.id}
        onClick={() => onSelect(font.id)}
        className={`w-full text-left rounded-xl border px-4 py-3 transition ${
          isActive ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'
        }`}
        aria-pressed={isActive}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500">{font.category}</div>
            <div className="text-sm font-medium text-gray-900">{font.label}</div>
          </div>
          {isActive && isSaved && <span className="text-xs text-gray-700">Geselecteerd • Opgeslagen</span>}
          {!isActive && isSaved && <span className="text-xs text-gray-700">Opgeslagen</span>}
          {isActive && !isSaved && <span className="text-xs text-gray-700">Geselecteerd</span>}
        </div>
        <div className={`mt-2 text-2xl text-gray-900 ${font.className}`}>Partner 1 & Partner 2</div>
        <div className={`mt-1 text-sm text-gray-700 ${font.className}`}>Voorbeeld titel van cadeau</div>
      </button>
    );
  };

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Lettertype"
      description="Kies een lettertype voor jullie namen en cadeautitels"
      footer={(
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={() => onApply(currentFontId)}
            disabled={!currentFontId || currentFontId === savedFontId}
            className="rounded-lg bg-black text-white px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Opslaan
          </button>
        </div>
      )}
    >
      <div className="space-y-4">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Zoek lettertypen..."
        />
        <div className="grid grid-cols-1 gap-3">
          {fonts.map(renderItem)}
        </div>
      </div>
    </SidePanel>
  );
}
