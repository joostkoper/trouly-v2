'use client';

import { useEffect, useState } from 'react';
import { SidePanel } from '@/components/ui/side-panel';
import { ColorPicker, hexToRgb, rgbToHex } from '@/components/ui/color-picker';
import { ChevronDown } from 'lucide-react';

interface ColorSelectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentColor?: string; // preview color (hex)
  savedColor?: string;   // persisted color (hex)
  onSelect: (hex: string) => void; // updates preview only
  currentOverlayPct?: number;
  savedOverlayPct?: number;
  onSelectOverlay: (pct: number) => void;
  onApply: (hex: string | undefined, opacityPct: number | undefined) => void; // persists
}

export function ColorSelectorDrawer({ isOpen, onClose, currentColor, savedColor, onSelect, currentOverlayPct, savedOverlayPct, onSelectOverlay, onApply }: ColorSelectorDrawerProps) {
  const [custom, setCustom] = useState(currentColor || '#FFFFFF');
  const [expanded, setExpanded] = useState(false);
  const [overlay, setOverlay] = useState<number>(typeof currentOverlayPct === 'number' ? currentOverlayPct : 0);
  const [overlayExpanded, setOverlayExpanded] = useState<boolean>(false);
  const [overlayEnabled, setOverlayEnabled] = useState<boolean>((typeof currentOverlayPct === 'number' ? currentOverlayPct : 0) > 0);
  const [lastNonZeroOverlay, setLastNonZeroOverlay] = useState<number>(Math.max(0, typeof currentOverlayPct === 'number' ? currentOverlayPct : 30));

  useEffect(() => {
    // keep local custom in sync with external updates (e.g., pipette)
    if (currentColor && currentColor !== custom) {
      setCustom(currentColor);
    }
  }, [currentColor, custom]);

  useEffect(() => {
    if (typeof currentOverlayPct === 'number' && currentOverlayPct !== overlay) {
      setOverlay(currentOverlayPct);
      setOverlayEnabled(currentOverlayPct > 0);
      if (currentOverlayPct > 0) setLastNonZeroOverlay(currentOverlayPct);
    }
  }, [currentOverlayPct, overlay]);

  useEffect(() => {
    if (!isOpen) {
      setCustom(currentColor || '#FFFFFF');
    }
  }, [isOpen, currentColor]);

  const DEFAULT_HEX = '#FFFFFF';
  const norm = (v?: string) => {
    if (!v) return DEFAULT_HEX;
    let s = v.trim().toUpperCase();
    if (/^#([A-F0-9]{3})$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return s;
  };
  const canApply = (norm(currentColor) !== norm(savedColor)) || (Number(currentOverlayPct ?? 0) !== Number(savedOverlayPct ?? 0));

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Kleur"
      description="Kies een kleur voor de tekst op de omslag"
      footer={(
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Annuleren
          </button>
          <button
            type="button"
            onClick={() => onApply(currentColor, overlay)}
            disabled={!canApply}
            className="rounded-lg bg-black text-white px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Opslaan
          </button>
        </div>
      )}
    >
      <div className="space-y-6">
        {/* Header: Tekstkleur with chevron */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Inklappen' : 'Uitklappen'}
            className="inline-flex items-center justify-center h-10 w-10 rounded-full border bg-white shadow-sm hover:bg-gray-50"
          >
            <ChevronDown className={`h-5 w-5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
          <div className="text-sm font-semibold uppercase tracking-wide text-gray-800">Tekstkleur</div>
        </div>

        {/* Collapsible content: color bar + controls */}
        <div className="space-y-4">
          {/* Color bar trigger */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="w-full rounded-lg border shadow-md overflow-hidden"
            aria-expanded={expanded}
            title="Kies kleur"
          >
            <div className="h-10 w-full" style={{ backgroundColor: currentColor || DEFAULT_HEX }} />
          </button>

          {expanded && (
            <div className="space-y-4">
              <ColorPicker
                value={custom || currentColor || DEFAULT_HEX}
                onChange={(hex) => {
                  setCustom(hex);
                  onSelect(hex);
                }}
                hidePreview
                showInputs={false}
              />

              {/* RGB + Pipette + Hex (compact) */}
              <div className="rounded-lg border p-3 bg-white shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium text-gray-900">Kleurdetails</div>
                  <button
                    type="button"
                    title="Pipet"
                  onClick={async () => {
                    try {
                      interface EyeDropperResult { sRGBHex: string }
                      interface EyeDropper { open: () => Promise<EyeDropperResult> }
                      const EyeDrop = (window as unknown as { EyeDropper?: new () => EyeDropper }).EyeDropper;
                      if (!EyeDrop) return;
                      const ed = new EyeDrop();
                      const result = await ed.open();
                      if (result?.sRGBHex) {
                        const picked = result.sRGBHex.toUpperCase();
                        setCustom(picked);
                        onSelect(picked);
                      }
                    } catch {
                      // user cancelled or unsupported
                      console.warn('EyeDropper not available or cancelled');
                    }
                  }}
                  className="rounded-md border px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                >
                  Pipet
                </button>
              </div>

              <div className="flex items-center gap-2">
                {(['r','g','b'] as const).map((ch) => {
                  const rgb = hexToRgb(custom) || { r: 255, g: 255, b: 255 };
                  const val = rgb[ch];
                  return (
                    <div key={ch} className="flex-1">
                      <label className="block text-[10px] text-gray-500 mb-1 uppercase">{ch}</label>
                      <input
                        type="number"
                        min={0}
                        max={255}
                        value={val}
                        onChange={(e) => {
                          const n = Math.max(0, Math.min(255, Number(e.target.value)));
                          const base = hexToRgb(custom) || { r: 255, g: 255, b: 255 };
                          const next = { ...base, [ch]: n } as { r: number; g: number; b: number };
                          const hx = rgbToHex(next);
                          setCustom(hx);
                          onSelect(hx);
                        }}
                        className="w-full rounded-md border px-2 py-1 text-xs bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label className="block text-[10px] text-gray-500 mb-1 uppercase w-10">HEX</label>
                <input
                  type="text"
                  value={custom}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCustom(v);
                    // basic validate; ColorPicker will also normalize if valid
                    if (/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v.trim())) {
                      onSelect(v.toUpperCase());
                    }
                  }}
                  className="flex-1 rounded-md border px-2 py-1 text-xs bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
                  placeholder="#FFFFFF"
                />
              </div>
              </div>

              {/* End of color controls */}
            </div>
          )}
        </div>

        {/* Separator */}
        <div className="h-px bg-gray-200 mx-3 rounded" />

        {/* Separate section: overlay opacity with chevron + title */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setOverlayExpanded((v) => !v)}
                aria-expanded={overlayExpanded}
                aria-label={overlayExpanded ? 'Inklappen' : 'Uitklappen'}
                className="inline-flex items-center justify-center h-10 w-10 rounded-full border bg-white shadow-sm hover:bg-gray-50"
              >
                <ChevronDown className={`h-5 w-5 transition-transform ${overlayExpanded ? 'rotate-180' : ''}`} />
              </button>
              <div className="text-sm font-semibold uppercase tracking-wide text-gray-800">Foto-overlay</div>
            </div>
            {/* Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !overlayEnabled;
                setOverlayEnabled(next);
                if (!next) {
                  // turning off
                  setLastNonZeroOverlay(overlay || lastNonZeroOverlay || 30);
                  setOverlay(0);
                  onSelectOverlay(0);
                } else {
                  // turning on
                  const v = lastNonZeroOverlay > 0 ? lastNonZeroOverlay : 30;
                  setOverlay(v);
                  onSelectOverlay(v);
                }
              }}
              aria-pressed={overlayEnabled}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${overlayEnabled ? 'bg-black' : 'bg-gray-200'}`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${overlayEnabled ? 'translate-x-5' : 'translate-x-1'}`}
              />
            </button>
          </div>
          {overlayExpanded && (
          <div className="rounded-lg border p-3 bg-white shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium text-gray-900">Dekking</div>
              <div className="text-xs text-gray-600">{Math.round(overlay)}%</div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={overlay}
              onChange={(e) => {
                const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                setOverlay(v);
                onSelectOverlay(v);
              }}
              className="w-full accent-black"
              disabled={!overlayEnabled}
            />
            <div className="flex justify-end mt-3">
              <button
                type="button"
                onClick={() => { setOverlayEnabled(false); setLastNonZeroOverlay(overlay || lastNonZeroOverlay || 30); setOverlay(0); onSelectOverlay(0); }}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Reset overlay
              </button>
            </div>
          </div>
          )}
        </div>
      </div>
    </SidePanel>
  );
}
