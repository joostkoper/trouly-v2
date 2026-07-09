'use client';

import { useEffect, useState } from 'react';
import { SidePanel } from '@/components/ui/side-panel';
import { COVER_BASE_OPTIONS, DEFAULT_COVER_BASE, DEFAULT_COVER_HPOS, type CoverBaseLayout, type CoverHPos, type CoverVPos, type CoverTAlign } from '@/lib/cover-layouts';
import { AlignHorizontalJustifyStart, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

interface LayoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentBaseId?: string | null; // working (preview) base
  savedBaseId?: string | null;   // persisted in DB
  onSelectBase: (id: CoverBaseLayout) => void; // update live preview
  currentHPos?: string | null;
  savedHPos?: string | null;
  onSelectHPos: (h: CoverHPos) => void;
  currentVPos?: string | null;
  savedVPos?: string | null;
  onSelectVPos: (v: CoverVPos) => void;
  currentTAlign?: string | null;
  savedTAlign?: string | null;
  onSelectTAlign: (t: CoverTAlign) => void;
  onApply: (base: CoverBaseLayout, h: CoverHPos, v: CoverVPos, t: CoverTAlign) => void;        // persist to DB
}

export function LayoutDrawer({ isOpen, onClose, currentBaseId, savedBaseId, onSelectBase, currentHPos, savedHPos, onSelectHPos, currentVPos, savedVPos, onSelectVPos, currentTAlign, savedTAlign, onSelectTAlign, onApply }: LayoutDrawerProps) {
  const [base, setBase] = useState<CoverBaseLayout>((currentBaseId as CoverBaseLayout) || DEFAULT_COVER_BASE);
  const [hpos, setHpos] = useState<CoverHPos>((currentHPos as CoverHPos) || DEFAULT_COVER_HPOS);
  const [vpos, setVpos] = useState<CoverVPos>((currentVPos as CoverVPos) || 'middle');
  const [talign, setTalign] = useState<CoverTAlign>((currentTAlign as CoverTAlign) || (hpos as CoverTAlign));

  useEffect(() => {
    if (isOpen) {
      setBase((currentBaseId as CoverBaseLayout) || DEFAULT_COVER_BASE);
      setHpos((currentHPos as CoverHPos) || DEFAULT_COVER_HPOS);
      setVpos((currentVPos as CoverVPos) || 'middle');
      setTalign((currentTAlign as CoverTAlign) || ((currentHPos as CoverTAlign) || 'left'));
    }
  }, [isOpen, currentBaseId, currentHPos, currentVPos, currentTAlign]);

  const savedH = (savedHPos as CoverHPos) || DEFAULT_COVER_HPOS;
  const savedT = (savedTAlign as CoverTAlign) || (savedH as CoverTAlign);
  const canApply = ((base || DEFAULT_COVER_BASE) !== ((savedBaseId as CoverBaseLayout) || DEFAULT_COVER_BASE))
    || ((hpos || DEFAULT_COVER_HPOS) !== savedH)
    || ((vpos || 'middle') !== ((savedVPos as CoverVPos) || 'middle'))
    || ((talign || (hpos as CoverTAlign)) !== savedT);

  const handleApply = () => {
    onApply(base, hpos, vpos, talign);
  };

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Indeling"
      description="Kies hoe de cover en tekst worden uitgelijnd"
      footer={(
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Annuleren</button>
          <button type="button" disabled={!canApply} onClick={handleApply} className="rounded-lg bg-black text-white px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed">Opslaan</button>
        </div>
      )}
    >
      {/* Vertical position selector */}
      <div className="mb-4">
        <div className="text-sm font-semibold uppercase tracking-wide text-gray-800 mb-2">Verticale positie</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { key: 'high', label: 'Top' },
            { key: 'middle', label: 'Middle' },
            { key: 'low', label: 'Bottom' },
          ] as { key: CoverVPos; label: string }[]).map(opt => (
            <button
              key={opt.key}
              type="button"
              onClick={() => { setVpos(opt.key); onSelectVPos(opt.key); }}
              className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${vpos === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              {/* Compact custom vertical icon */}
              <div className="relative h-5 w-6">
                <div className={`absolute ${opt.key === 'high' ? 'top-1' : opt.key === 'middle' ? 'top-1/2 -translate-y-1/2' : 'bottom-1'} left-1/2 -translate-x-1/2 w-5 space-y-0.5`}>
                  <div className="h-0.5 w-4 bg-gray-800 rounded" />
                  <div className="h-0.5 w-4 bg-gray-800 rounded" />
                  <div className="h-0.5 w-4 bg-gray-800 rounded" />
                </div>
              </div>
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Horizontal position selector */}
      <div className="mb-5">
        <div className="text-sm font-semibold uppercase tracking-wide text-gray-800 mb-2">Horizontale uitlijning</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { key: 'left', label: 'Links' },
            { key: 'center', label: 'Midden' },
            { key: 'right', label: 'Rechts' },
          ] as { key: CoverHPos; label: string }[]).map(opt => (
            <button
              key={opt.key}
              type="button"
              onClick={() => { setHpos(opt.key); onSelectHPos(opt.key); }}
              className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${hpos === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              {opt.key === 'left' && <AlignHorizontalJustifyStart className="h-4 w-4" />}
              {opt.key === 'center' && <AlignHorizontalJustifyCenter className="h-4 w-4" />}
              {opt.key === 'right' && <AlignHorizontalJustifyEnd className="h-4 w-4" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Text alignment selector */}
      <div className="mb-5">
        <div className="text-sm font-semibold uppercase tracking-wide text-gray-800 mb-2">Tekst uitlijning</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { key: 'left', label: 'Links' },
            { key: 'center', label: 'Midden' },
            { key: 'right', label: 'Rechts' },
          ] as { key: CoverTAlign; label: string }[]).map(opt => (
            <button
              key={opt.key}
              type="button"
              onClick={() => { setTalign(opt.key); onSelectTAlign(opt.key); }}
              className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${talign === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              {opt.key === 'left' && <AlignLeft className="h-4 w-4" />}
              {opt.key === 'center' && <AlignCenter className="h-4 w-4" />}
              {opt.key === 'right' && <AlignRight className="h-4 w-4" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Base layout cards */}
      <div className="grid grid-cols-1 gap-4">
        {COVER_BASE_OPTIONS.map((opt) => {
          const isActive = (base || DEFAULT_COVER_BASE) === opt.id;
          const isSaved = ((savedBaseId as CoverBaseLayout) || DEFAULT_COVER_BASE) === opt.id;
          const status = isActive && isSaved ? 'Geselecteerd • Opgeslagen' : isActive ? 'Geselecteerd' : isSaved ? 'Opgeslagen' : '';

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => { setBase(opt.id); onSelectBase(opt.id); }}
              className={`text-left rounded-xl border bg-white transition overflow-hidden ${isActive ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
              aria-pressed={isActive}
            >
              {/* Preview card */}
              <div className="h-40 w-full relative bg-gray-200">
                {/* Photo */}
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=60')] bg-cover bg-center" />
                {/* No extra global shading; rely on per-layout visuals only */}
                {/* Base visuals */}
                {opt.id === 'panel' && (
                  <div className={`absolute top-1/2 ${hpos === 'left' ? 'left-6 -translate-x-0' : hpos === 'right' ? 'right-6 translate-x-0' : 'left-1/2 -translate-x-1/2'} -translate-y-1/2 w-1/2 bg-black/30 backdrop-blur-[2px] ring-1 ring-white/10 rounded-lg h-20`} />
                )}
                {opt.id === 'glass' && (
                  <div className={`absolute top-1/2 ${hpos === 'left' ? 'left-1/3 -translate-x-1/3' : hpos === 'right' ? 'right-1/3 translate-x-1/3' : 'left-1/2 -translate-x-1/2'} -translate-y-1/2 w-1/2 h-20 rounded-xl bg-white/10 backdrop-blur-md ring-1 ring-white/20`} />
                )}

                {/* Title bars to hint text alignment */}
                <div className={`absolute top-1/2 -translate-y-1/2 w-2/3 space-y-2 ${hpos === 'left' ? 'left-6' : hpos === 'right' ? 'right-6' : 'left-1/2 -translate-x-1/2'} ${talign === 'left' ? 'text-left' : talign === 'right' ? 'text-right' : 'text-center'}`}>
                  <div className={`h-3 bg-white/90 rounded w-2/3 ${talign === 'center' ? 'mx-auto' : talign === 'right' ? 'ml-auto' : ''}`} />
                  <div className={`h-3 bg-white/70 rounded w-1/2 ${talign === 'center' ? 'mx-auto' : talign === 'right' ? 'ml-auto' : ''}`} />
                </div>
              </div>

              {/* Meta */}
              <div className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{opt.label}</div>
                    <div className="text-xs text-gray-500">{opt.description}</div>
                  </div>
                  {status && (
                    <div className="text-xs text-gray-600">{status}</div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </SidePanel>
  );
}
