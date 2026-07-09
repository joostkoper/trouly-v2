'use client';

import { useEffect, useMemo, useState } from 'react';
import { SidePanel } from '@/components/ui/side-panel';
import { ChevronDown, AlignHorizontalJustifyStart, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import { ColorPicker, hexToRgb, rgbToHex } from '@/components/ui/color-picker';
import { FONT_OPTIONS, type FontOption } from '@/lib/fonts';
import { COVER_BASE_OPTIONS, DEFAULT_COVER_BASE, type CoverBaseLayout, type CoverHPos, type CoverVPos, type CoverTAlign } from '@/lib/cover-layouts';

interface DesignDrawerProps {
  isOpen: boolean;
  onClose: () => void;

  // Font
  currentFontId?: string;
  savedFontId?: string;
  onSelectFont: (id: string) => void;

  // Text color
  currentColor?: string;
  savedColor?: string;
  onSelectColor: (hex: string) => void;

  // Photo overlay
  currentOverlayPct?: number;
  savedOverlayPct?: number;
  onSelectOverlay: (pct: number) => void;

  // Layout (Indeling)
  currentBaseId?: string;
  savedBaseId?: string;
  onSelectBase: (id: CoverBaseLayout) => void;

  currentHPos?: string;
  savedHPos?: string;
  onSelectHPos: (h: CoverHPos) => void;

  currentVPos?: string;
  savedVPos?: string;
  onSelectVPos: (v: CoverVPos) => void;

  currentTAlign?: string;
  savedTAlign?: string;
  onSelectTAlign: (t: CoverTAlign) => void;

  // Persist
  onApply: (opts: { fontId?: string; color?: string; overlayPct?: number; base?: CoverBaseLayout; hpos?: CoverHPos; vpos?: CoverVPos; talign?: CoverTAlign }) => void;
}

export function DesignDrawer({ isOpen, onClose, currentFontId, savedFontId, onSelectFont, currentColor, savedColor, onSelectColor, currentOverlayPct, savedOverlayPct, onSelectOverlay, currentBaseId, savedBaseId, onSelectBase, currentHPos, savedHPos, onSelectHPos, currentVPos, savedVPos, onSelectVPos, currentTAlign, savedTAlign, onSelectTAlign, onApply }: DesignDrawerProps) {
  // Sections collapsed by default
  const [fontExpanded, setFontExpanded] = useState(false);
  const [colorExpanded, setColorExpanded] = useState(false);
  const [overlayExpanded, setOverlayExpanded] = useState(false);
  const [layoutExpanded, setLayoutExpanded] = useState(false);

  // Local working state
  const [workingFont, setWorkingFont] = useState<string | undefined>(currentFontId);
  const [customColor, setCustomColor] = useState(currentColor || '#FFFFFF');
  const [overlay, setOverlay] = useState<number>(typeof currentOverlayPct === 'number' ? currentOverlayPct : 0);

  useEffect(() => {
    setWorkingFont(currentFontId);
  }, [currentFontId]);

  useEffect(() => {
    if (!isOpen) {
      setCustomColor(currentColor || '#FFFFFF');
      setOverlay(typeof currentOverlayPct === 'number' ? currentOverlayPct : 0);
      // collapsed defaults are restored by parent; keep simple here
    }
  }, [isOpen, currentColor, currentOverlayPct]);

  // Always start with all sections collapsed when opening
  useEffect(() => {
    if (isOpen) {
      setLayoutExpanded(false);
      setFontExpanded(false);
      setColorExpanded(false);
      setOverlayExpanded(false);
    }
  }, [isOpen]);

  const DEFAULT_HEX = '#FFFFFF';
  const normHex = (v?: string) => {
    if (!v) return DEFAULT_HEX;
    let s = v.trim().toUpperCase();
    if (/^#([A-F0-9]{3})$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return s;
  };

  const isDirtyFont = (workingFont || '') !== (savedFontId || '');
  const isDirtyColor = normHex(currentColor) !== normHex(savedColor);
  const isDirtyOverlay = Number(currentOverlayPct ?? 0) !== Number(savedOverlayPct ?? 0);
  const isDirtyBase = (currentBaseId || DEFAULT_COVER_BASE) !== (savedBaseId || DEFAULT_COVER_BASE);
  const isDirtyH = (currentHPos || 'left') !== (savedHPos || 'left');
  const isDirtyV = (currentVPos || 'middle') !== (savedVPos || 'middle');
  const isDirtyT = (currentTAlign || (savedHPos || 'left')) !== (savedTAlign || (savedHPos || 'left'));
  const canApply = isDirtyFont || isDirtyColor || isDirtyOverlay || isDirtyBase || isDirtyH || isDirtyV || isDirtyT;

  const handleApply = () => {
    onApply({
      fontId: workingFont,
      color: currentColor,
      overlayPct: currentOverlayPct,
      base: (currentBaseId as CoverBaseLayout) || DEFAULT_COVER_BASE,
      hpos: (currentHPos as CoverHPos) || 'left',
      vpos: (currentVPos as CoverVPos) || 'middle',
      talign: (currentTAlign as CoverTAlign) || ((currentHPos as CoverTAlign) || 'left'),
    });
  };

  const fonts = FONT_OPTIONS;

  const handleResetLayout = () => {
    onSelectBase(DEFAULT_COVER_BASE);
    onSelectHPos('left');
    onSelectVPos('middle');
    onSelectTAlign('left');
  };

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Design"
      description="Beheer indeling (positie & uitlijning), lettertype, tekstkleur en foto-overlay"
      footer={(
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Annuleren</button>
          <button type="button" disabled={!canApply} onClick={handleApply} className="rounded-lg bg-black text-white px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed">Opslaan</button>
        </div>
      )}
    >
      <div className="space-y-6">
        {/* Indeling section */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setLayoutExpanded((v) => !v)}
            aria-expanded={layoutExpanded}
            className="inline-flex items-center gap-3 rounded-md px-1 py-1 text-left hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${layoutExpanded ? 'rotate-180' : ''}`} />
            <span className="text-sm font-semibold uppercase tracking-wide text-gray-800">Indeling</span>
          </button>
          <p className="ml-12 text-[11px] text-gray-500">Kies hoe de cover en tekst worden uitgelijnd.</p>
          {layoutExpanded && (
            <div className="space-y-5">
              {/* Horizontal placement */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-2">Horizontale uitlijning</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { key: 'left', label: 'Links' },
                    { key: 'center', label: 'Midden' },
                    { key: 'right', label: 'Rechts' },
                  ] as { key: CoverHPos; label: string }[]).map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSelectHPos(opt.key)}
                      title={`Plaatsing ${opt.label.toLowerCase()}`}
                      aria-label={`Plaatsing ${opt.label.toLowerCase()}`}
                      className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${currentHPos === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      {opt.key === 'left' && <AlignHorizontalJustifyStart className="h-4 w-4" />}
                      {opt.key === 'center' && <AlignHorizontalJustifyCenter className="h-4 w-4" />}
                      {opt.key === 'right' && <AlignHorizontalJustifyEnd className="h-4 w-4" />}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Text alignment */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-2">Tekst uitlijning</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { key: 'left', label: 'Links' },
                    { key: 'center', label: 'Midden' },
                    { key: 'right', label: 'Rechts' },
                  ] as { key: CoverTAlign; label: string }[]).map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSelectTAlign(opt.key)}
                      title={`Tekst ${opt.label.toLowerCase()}`}
                      aria-label={`Tekst ${opt.label.toLowerCase()}`}
                      className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${currentTAlign === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      {opt.key === 'left' && <AlignLeft className="h-4 w-4" />}
                      {opt.key === 'center' && <AlignCenter className="h-4 w-4" />}
                      {opt.key === 'right' && <AlignRight className="h-4 w-4" />}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Vertical position */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-2">Verticale positie</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { key: 'high', label: 'Top' },
                    { key: 'middle', label: 'Middle' },
                    { key: 'low', label: 'Bottom' },
                  ] as { key: CoverVPos; label: string }[]).map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSelectVPos(opt.key)}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`rounded-lg border px-3 py-2 text-sm flex items-center justify-center gap-2 ${currentVPos === opt.key ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
                    >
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

              {/* Base layout type title + help */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-700 mb-1">Basis lay-out</div>
                <p className="text-[11px] text-gray-500 mb-3">Kies een basis lay-out: Klassiek, Paneel of Glas.</p>
              </div>

              {/* Base layout cards */}
              <div className="grid grid-cols-1 gap-3">
                {COVER_BASE_OPTIONS.map(opt => {
                  const isActive = (currentBaseId || DEFAULT_COVER_BASE) === opt.id;
                  const isSaved = (savedBaseId || DEFAULT_COVER_BASE) === opt.id;
                  const status = isActive && isSaved ? 'Geselecteerd • Opgeslagen' : isActive ? 'Geselecteerd' : isSaved ? 'Opgeslagen' : '';
                  return (
                    <button key={opt.id} type="button" onClick={() => onSelectBase(opt.id)} title={`Selecteer ${opt.label}`} aria-label={`Selecteer ${opt.label}`} className={`text-left rounded-xl border bg-white transition overflow-hidden ${isActive ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`} aria-pressed={isActive}>
                      <div className="h-36 w-full relative bg-gray-200">
                        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=60')] bg-cover bg-center" />
                        {/* Unified content anchor (card + text bars stay in sync) */}
                        <div className={`absolute ${currentVPos === 'high' ? 'top-4' : currentVPos === 'middle' ? 'top-1/2 -translate-y-1/2' : 'bottom-4'} ${currentHPos === 'left' ? 'left-4' : currentHPos === 'right' ? 'right-4' : 'left-1/2 -translate-x-1/2'} w-1/2 h-16`}>
                          {/* Panel/Glass background within anchor */}
                          {opt.id === 'panel' && (
                            <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] ring-1 ring-white/10 rounded-lg" />
                          )}
                          {opt.id === 'glass' && (
                            <div className="absolute inset-0 rounded-xl bg-white/10 backdrop-blur-md ring-1 ring-white/20" />
                          )}
                          {/* Text bars inside the same anchor area, stacked and aligned */}
                          <div className={`relative z-10 h-full w-full flex flex-col justify-center gap-1 px-3 ${currentTAlign === 'left' ? 'items-start' : currentTAlign === 'right' ? 'items-end' : 'items-center'}`}>
                            <div className="h-2 bg-white/90 rounded w-1/2" />
                            <div className="h-1.5 bg-white/70 rounded w-1/3" />
                          </div>
                        </div>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{opt.label}</div>
                          <div className="text-xs text-gray-500">{opt.description}</div>
                        </div>
                        {status && <div className="text-xs text-gray-600">{status}</div>}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Reset to defaults */}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleResetLayout}
                  title="Herstel indeling naar standaard"
                  aria-label="Herstel indeling naar standaard"
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Reset indeling
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Divider between Indeling and Lettertype */}
        <div className="h-px bg-gray-200 mx-3 rounded" />

        {/* Lettertype section */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setFontExpanded((v) => !v)}
            aria-expanded={fontExpanded}
            className="inline-flex items-center gap-3 rounded-md px-1 py-1 text-left hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${fontExpanded ? 'rotate-180' : ''}`} />
            <span className="text-sm font-semibold uppercase tracking-wide text-gray-800">Lettertype</span>
          </button>
          <p className="ml-12 text-[11px] text-gray-500">Kies het lettertype voor covertekst en koppen.</p>
          {fontExpanded && (
            <div className="grid grid-cols-1 gap-3">
              {fonts.map((font: FontOption) => {
                const isActive = (currentFontId || '') === font.id;
                const isSaved = (savedFontId || '') === font.id;
                const status = isActive && isSaved ? 'Geselecteerd • Opgeslagen' : isActive ? 'Geselecteerd' : isSaved ? 'Opgeslagen' : '';
                return (
                  <button
                    key={font.id}
                    onClick={() => { setWorkingFont(font.id); onSelectFont(font.id); }}
                    className={`w-full text-left rounded-xl border px-4 py-3 transition ${isActive ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300'}`}
                    aria-pressed={isActive}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs uppercase tracking-wide text-gray-500">{font.category}</div>
                        <div className="text-sm font-medium text-gray-900">{font.label}</div>
                      </div>
                      {status && <span className="text-xs text-gray-700">{status}</span>}
                    </div>
                    <div className={`mt-2 text-2xl text-gray-900 ${font.className}`}>Partner 1 & Partner 2</div>
                    <div className={`mt-1 text-sm text-gray-700 ${font.className}`}>Voorbeeld titel van cadeau</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Divider between Lettertype and Tekstkleur */}
        <div className="h-px bg-gray-200 mx-3 rounded" />

        {/* Tekstkleur section */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setColorExpanded((v) => !v)}
            aria-expanded={colorExpanded}
            className="inline-flex items-center gap-3 rounded-md px-1 py-1 text-left hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${colorExpanded ? 'rotate-180' : ''}`} />
            <span className="text-sm font-semibold uppercase tracking-wide text-gray-800">Tekstkleur</span>
          </button>
          {/* Help text always visible */}
          <p className="ml-12 text-[11px] text-gray-500">Stel de kleur van de covertekst in.</p>
          {colorExpanded && (
            <div className="space-y-4">
              {/* Color bar inside expanded area */}
              <div className="w-full rounded-lg border shadow-md overflow-hidden">
                <div className="h-10 w-full" style={{ backgroundColor: currentColor || DEFAULT_HEX }} />
              </div>
              <ColorPicker value={customColor || currentColor || DEFAULT_HEX} onChange={(hex) => { setCustomColor(hex); onSelectColor(hex); }} hidePreview showInputs={false} />
              <div className="rounded-lg border p-3 bg-white shadow-sm space-y-3">
                <div className="text-sm font-medium text-gray-900">Kleurdetails</div>
                <div className="flex items-center gap-2">
                  {(['r','g','b'] as const).map((ch) => {
                    const rgb = hexToRgb(customColor) || { r: 255, g: 255, b: 255 };
                    const val = rgb[ch];
                    return (
                      <div key={ch} className="flex-1">
                        <label className="block text-[10px] text-gray-500 mb-1 uppercase">{ch}</label>
                        <input type="number" min={0} max={255} value={val} onChange={(e) => { const n = Math.max(0, Math.min(255, Number(e.target.value))); const base = hexToRgb(customColor) || { r: 255, g: 255, b: 255 }; const next = { ...base, [ch]: n } as { r: number; g: number; b: number }; const hx = rgbToHex(next); setCustomColor(hx); onSelectColor(hx); }} className="w-full rounded-md border px-2 py-1 text-xs bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300" />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase w-10">HEX</label>
                  <input type="text" value={customColor} onChange={(e) => { const v = e.target.value; setCustomColor(v); if (/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v.trim())) { onSelectColor(v.toUpperCase()); } }} className="flex-1 rounded-md border px-2 py-1 text-xs bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300" placeholder="#FFFFFF" />
                </div>
                <div className="flex justify-end">
                  <button type="button" onClick={() => { setCustomColor(DEFAULT_HEX); onSelectColor(DEFAULT_HEX); }} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">Reset naar standaard</button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Divider between Tekstkleur and Foto-overlay */}
        <div className="h-px bg-gray-200 mx-3 rounded" />

        {/* Foto-overlay section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setOverlayExpanded((v) => !v)}
              aria-expanded={overlayExpanded}
              className="inline-flex items-center gap-3 rounded-md px-1 py-1 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${overlayExpanded ? 'rotate-180' : ''}`} />
              <span className="text-sm font-semibold uppercase tracking-wide text-gray-800">Foto-overlay</span>
            </button>
            {/* No toggle per request */}
          </div>
          {/* Help text always visible */}
          <p className="ml-12 text-[11px] text-gray-500">Bepaal de dekking van de foto voor betere leesbaarheid.</p>
          {overlayExpanded && (
            <div className="rounded-lg border p-3 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-medium text-gray-900">Dekking</div>
                <div className="text-xs text-gray-600">{Math.round(overlay)}%</div>
              </div>
              <input type="range" min={0} max={100} value={overlay} onChange={(e) => { const v = Math.max(0, Math.min(100, Number(e.target.value) || 0)); setOverlay(v); onSelectOverlay(v); }} className="w-full accent-black" />
              <div className="flex justify-end mt-3">
                <button type="button" onClick={() => { setOverlay(0); onSelectOverlay(0); }} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">Reset overlay</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SidePanel>
  );
}
