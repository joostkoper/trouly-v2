'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type RGB = { r: number; g: number; b: number };
type HSV = { h: number; s: number; v: number };

export interface ColorPickerProps {
  value?: string; // hex like #RRGGBB or #RGB
  onChange: (hex: string) => void;
  className?: string;
  hidePreview?: boolean; // hide big preview bar
  showInputs?: boolean;  // show RGB/Hex inputs
}

// ---------- Color utils ----------
function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function componentToHex(n: number) {
  const v = clamp(Math.round(n), 0, 255);
  return v.toString(16).padStart(2, '0');
}

export function rgbToHex({ r, g, b }: RGB) {
  return `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RGB | null {
  if (!hex) return null;
  let v = hex.trim().replace(/^#/, '');
  if (v.length === 3) {
    v = v.split('').map((c) => c + c).join('');
  }
  if (!/^[A-Fa-f0-9]{6}$/.test(v)) return null;
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  return { r, g, b };
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  if (d !== 0) {
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 1);
        break;
      case gn:
        h = (bn - rn) / d + 3;
        break;
      case bn:
        h = (rn - gn) / d + 5;
        break;
    }
    h *= 60;
  }
  return { h, s, v };
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0, gn = 0, bn = 0;
  if (h >= 0 && h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h >= 60 && h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h >= 120 && h < 180) [rn, gn, bn] = [0, c, x];
  else if (h >= 180 && h < 240) [rn, gn, bn] = [0, x, c];
  else if (h >= 240 && h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return { r: Math.round((rn + m) * 255), g: Math.round((gn + m) * 255), b: Math.round((bn + m) * 255) };
}

export function isValidHex(hex: string) {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(hex.trim());
}

// ---------- Component ----------
export function ColorPicker({ value, onChange, className, hidePreview = false, showInputs = true }: ColorPickerProps) {
  const initialHex = useMemo(() => (isValidHex(value || '') ? (value as string).toUpperCase() : '#FFFFFF'), [value]);
  const [hex, setHex] = useState<string>(initialHex);
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(hexToRgb(initialHex) || { r: 255, g: 255, b: 255 }));
  const [rgb, setRgb] = useState<RGB>(() => hexToRgb(initialHex) || { r: 255, g: 255, b: 255 });
  const [hexError, setHexError] = useState<string | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const rafId = useRef<number | null>(null);
  const lastSentRef = useRef<number>(0);

  useEffect(() => {
    if (isInteracting) return; // avoid feedback while dragging
    if (!isValidHex(value || '')) return;
    const normalized = (value as string).toUpperCase();
    if (normalized === hex) return;
    const rgbVal = hexToRgb(normalized)!;
    setHex(normalized);
    setRgb(rgbVal);
    setHsv(rgbToHsv(rgbVal));
  }, [value, isInteracting, hex]);

  const notify = useCallback((hsvVal: HSV) => {
    const rgbVal = hsvToRgb(hsvVal);
    const hx = rgbToHex(rgbVal);
    setHsv(hsvVal);
    setRgb(rgbVal);
    setHex(hx);
    // throttle external onChange to animation frame to reduce flicker
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minInterval = 32; // ~30fps to reduce flicker on low-end devices
    const schedule = () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        lastSentRef.current = now;
        onChange(hx);
      });
    };
    if (now - lastSentRef.current >= minInterval) {
      schedule();
    } else {
      // coalesce very frequent updates
      if (rafId.current) cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        lastSentRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
        onChange(hx);
      });
    }
  }, [onChange]);

  const handleHexChange = (v: string) => {
    setHex(v);
    if (!isValidHex(v)) {
      setHexError('Ongeldige HEX-code');
      return;
    }
    setHexError(null);
    const rgbVal = hexToRgb(v)!;
    setRgb(rgbVal);
    const hsvVal = rgbToHsv(rgbVal);
    setHsv(hsvVal);
    onChange(rgbToHex(rgbVal));
  };

  const handleRgbChange = (channel: keyof RGB, v: string) => {
    const n = Number(v);
    if (Number.isNaN(n)) return;
    const next = { ...rgb, [channel]: clamp(Math.round(n), 0, 255) } as RGB;
    setRgb(next);
    const hsvVal = rgbToHsv(next);
    notify(hsvVal);
  };

  // Saturation/Value area interactions
  const svRef = useRef<HTMLDivElement>(null);
  const onPointerDownSV = (e: React.PointerEvent) => {
    const el = svRef.current;
    if (!el) return;
    setIsInteracting(true);
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const handle = (clientX: number, clientY: number) => {
      const x = clamp(clientX - rect.left, 0, rect.width);
      const y = clamp(clientY - rect.top, 0, rect.height);
      const s = x / rect.width;
      const v = 1 - y / rect.height;
      notify({ h: hsv.h, s, v });
    };
    handle(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => handle(ev.clientX, ev.clientY);
    const up = (_ev: PointerEvent) => {
      el.releasePointerCapture(e.pointerId);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setTimeout(() => setIsInteracting(false), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // Hue slider interactions
  const hueRef = useRef<HTMLDivElement>(null);
  const onPointerDownHue = (e: React.PointerEvent) => {
    const el = hueRef.current;
    if (!el) return;
    setIsInteracting(true);
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const handle = (clientX: number) => {
      const x = clamp(clientX - rect.left, 0, rect.width);
      const h = (x / rect.width) * 360;
      notify({ h, s: hsv.s, v: hsv.v });
    };
    handle(e.clientX);
    const move = (ev: PointerEvent) => handle(ev.clientX);
    const up = (_ev: PointerEvent) => {
      el.releasePointerCapture(e.pointerId);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setTimeout(() => setIsInteracting(false), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const hueRgb = hsvToRgb({ h: hsv.h, s: 1, v: 1 });
  const hueCss = `rgb(${hueRgb.r}, ${hueRgb.g}, ${hueRgb.b})`;
  const markerStyle = {
    left: `${hsv.s * 100}%`,
    top: `${(1 - hsv.v) * 100}%`,
  } as const;
  const hueMarkerStyle = {
    left: `${(hsv.h / 360) * 100}%`,
  } as const;

  return (
    <div className={`w-full space-y-4 ${className ?? ''}`}>
      {/* Big preview */}
      {!hidePreview && (
        <div className="rounded-lg h-24 w-full border shadow-md" style={{ backgroundColor: hex }} />
      )}

      {/* SV area */}
      <div className="space-y-3">
        <div
          ref={svRef}
          onPointerDown={onPointerDownSV}
          className="relative h-44 w-full rounded-lg cursor-crosshair touch-none"
          style={{
            background:
              `linear-gradient(to top, #000, rgba(0,0,0,0)), ` +
              `linear-gradient(to right, #fff, ${hueCss})`,
          }}
        >
          <div
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow will-change-[left,top]"
            style={markerStyle}
          />
        </div>

        {/* Hue slider */}
        <div
          ref={hueRef}
          onPointerDown={onPointerDownHue}
          className="relative h-3 w-full rounded-lg cursor-ew-resize touch-none shadow-inner"
          style={{
            background:
              'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
          }}
        >
          <div
            className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow will-change-[left]"
            style={hueMarkerStyle}
          />
        </div>
      </div>

      {/* Inputs */}
      {showInputs && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg border p-4 bg-white shadow-sm space-y-3">
            <div className="text-sm font-medium text-gray-900">RGB</div>
            <div className="flex items-center gap-3">
              {(['r', 'g', 'b'] as (keyof RGB)[]).map((ch) => (
                <div key={ch} className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1 uppercase">{ch.toUpperCase()}</label>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[ch]}
                    onChange={(e) => handleRgbChange(ch, e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border p-4 bg-white shadow-sm space-y-3">
            <div className="text-sm font-medium text-gray-900">Hex</div>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={hex}
                onChange={(e) => handleHexChange(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
                placeholder="#FFFFFF"
              />
            </div>
            {hexError && <div className="text-xs text-red-600">{hexError}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
